# HCC Shop online zetten op Azure

Deze handleiding zet de shop eenmalig op **Azure Container Apps** (regio Sweden
Central, naast de Supabase-database in Stockholm). Daarna gaat elke push naar
`main` automatisch online via GitHub Actions.

**Kosten:** €0 per maand binnen het gratis tegoed van Azure (2 miljoen
verzoeken, 180.000 vCPU-seconden en 360.000 GiB-seconden per maand, plus 100 GB
dataverkeer). De app valt stil als er geen verkeer is; het eerste bezoek daarna
duurt enkele seconden.

## Hoe het in elkaar zit

| Onderdeel | Waar | Kost |
|---|---|---|
| Website en API | Azure Container Apps (Sweden Central) | gratis tegoed |
| Containerimage | GitHub Container Registry (ghcr.io) | gratis |
| Bouwen en uitrollen | GitHub Actions (`.github/workflows/deploy.yml`) | gratis |
| Batches elk uur verwerken | GitHub Actions (`.github/workflows/process-batches.yml`) | gratis |
| Database en foto's | Supabase | gratis plan |

Geheimen (database, Stripe, wachtwoorden) staan alleen in Azure, als secrets van
de container app. Ze zitten nooit in de image of in git.

---

## 0. Vooraf

- De code staat op GitHub, en de branch die online moet staat op `main`
  (merge `phase/6-i18n` via een pull request naar `main`). Uitrollen gebeurt
  alleen vanaf `main`.
- Je hebt een bankkaart met een **Visa- of Mastercard-logo** (debet mag, prepaid
  niet).

## 1. Azure-account en budgetwaarschuwing

1. Maak een account op <https://azure.microsoft.com> (liefst met een
   HCC-e-mailadres, zodat het niet aan één persoon hangt).
2. Kies betalen per gebruik ("pay-as-you-go"). Azure stopt **niet** vanzelf bij
   een bedrag, dus zet meteen een waarschuwing:
   **Portal → Cost Management → Budgets → Add**: bedrag €5 per maand,
   waarschuwingen bij 50% en 100%, naar jouw e-mailadres.

## 2. Cloud Shell openen

Open <https://portal.azure.com>, klik bovenaan op het Cloud Shell-icoon (`>_`)
en kies **Bash**. Kies bij de eerste keer **"No storage account required"**
(anders betaal je voor opslag).

Zet deze variabelen (pas aan waar nodig) en laat de shell open voor de volgende
stappen:

```bash
RG=hcc-shop
LOCATION=swedencentral
ENV_NAME=hcc-shop-env
APP=hcc-shop
GH_OWNER=MikeVanoosthuyze        # GitHub-gebruiker of -organisatie
GH_REPO=hcc-shop
```

## 3. Resource group en omgeving aanmaken

```bash
az extension add --name containerapp --upgrade
az provider register --namespace Microsoft.App --wait
az group create --name $RG --location $LOCATION
az containerapp env create --name $ENV_NAME --resource-group $RG \
  --location $LOCATION --logs-destination none
```

`--logs-destination none` slaat geen logs op (dat kost geld). Live meekijken
blijft mogelijk, zie stap 11.

## 4. Eerste image bouwen

1. GitHub → repo → **Settings → Secrets and variables → Actions → Variables**,
   voeg toe:
   - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`: de publieke Stripe-sleutel
     (`pk_test_...` om te testen, later `pk_live_...`)
   - `NEXT_PUBLIC_PHOTOS_BASE_URL`:
     `https://umcjayfxjiezgjabfrlh.supabase.co/storage/v1/object/public/photos`
2. GitHub → **Actions → Deploy → Run workflow** op `main`. De job `build` zet de
   image op `ghcr.io/<owner>/hcc-shop`. De job `deploy` wordt overgeslagen
   zolang stap 8 niet gedaan is; dat is normaal.

## 5. Azure toegang geven tot de image

De image staat in GitHub Container Registry. Kies één van beide:

- **Package publiek maken** (eenvoudigst, geen token dat kan vervallen): GitHub →
  jouw profiel → **Packages → hcc-shop → Package settings → Change visibility →
  Public**. De image bevat de code en de publieke Stripe-sleutel, geen
  geheimen. Doe dit alleen als de code publiek mag zijn.
- **Privé houden**: maak een token: GitHub → **Settings → Developer settings →
  Personal access tokens → Tokens (classic) → Generate new token**, alleen
  scope `read:packages`. Een vervallen token betekent dat Azure de image niet
  meer kan ophalen en de site niet meer opstart; kies een lange geldigheid en
  zet een herinnering in je agenda.

## 6. Container app aanmaken

Vul de waarden tussen `<...>` in. Gebruik **nieuwe, sterke** waarden voor
`CRON_SECRET` en het admin-wachtwoord (bijvoorbeeld `openssl rand -hex 32` in
Cloud Shell). De webhook-secret van Stripe ken je pas in stap 9: zet daar
voorlopig `whsec_placeholder`.

```bash
az containerapp create --name $APP --resource-group $RG --environment $ENV_NAME \
  --image ghcr.io/${GH_OWNER,,}/$GH_REPO:latest \
  --ingress external --target-port 3000 \
  --min-replicas 0 --max-replicas 1 \
  --cpu 0.25 --memory 0.5Gi \
  --secrets \
    database-url='<DATABASE_URL: Supabase pooler, poort 6543>' \
    stripe-secret-key='<sk_test_... of sk_live_...>' \
    stripe-webhook-secret='whsec_placeholder' \
    cron-secret='<lange willekeurige waarde>' \
    admin-password='<sterk wachtwoord>' \
  --env-vars \
    DATABASE_URL=secretref:database-url \
    STRIPE_SECRET_KEY=secretref:stripe-secret-key \
    STRIPE_WEBHOOK_SECRET=secretref:stripe-webhook-secret \
    CRON_SECRET=secretref:cron-secret \
    ADMIN_PASSWORD=secretref:admin-password
```

Bij een **privé** package voeg je toe:
`--registry-server ghcr.io --registry-username $GH_OWNER --registry-password '<token uit stap 5>'`

- `--min-replicas 0`: valt stil zonder verkeer (gratis).
- `--max-replicas 1`: begrenst de kosten.
- `0.25` vCPU / `0.5Gi`: de app gebruikt ±300 MB. Zie je herstarts wegens
  geheugen, zet dan `--cpu 0.5 --memory 1Gi` (minder gratis uren per maand).

Het adres van de shop:

```bash
az containerapp show --name $APP --resource-group $RG \
  --query properties.configuration.ingress.fqdn -o tsv
```

Open `https://<dat adres>` in je browser. Start de app niet, kijk dan in stap 11
naar de logs; ontbreekt een variabele, dan staat dat er letterlijk.

## 7. Batches elk uur laten verwerken

Twee oproepen naar `/api/cron/batches`; dubbel aanroepen kan geen kwaad.

**Hoofdtrigger: Azure Container Apps Job `hcc-shop-cron`** (gratis tegoed).
Elk uur om :07 (UTC) roept een klein curl-image (`quay.io/curl/curl`) de shop
aan met het geheim `cron-secret`. Een run is alleen "Succeeded" als de shop
`"ok":true` antwoordt.

- Overzicht: `az containerapp job execution list --name hcc-shop-cron --resource-group hcc-shop -o table`
- Handmatig starten: `az containerapp job start --name hcc-shop-cron --resource-group hcc-shop`
- Wijzig je ooit `CRON_SECRET`, zet dan dezelfde waarde in de container app,
  in deze job (`az containerapp job secret set ... --secrets cron-secret=...`)
  en in GitHub.

**Reserve: GitHub Actions** (`.github/workflows/process-batches.yml`). GitHub
voert geplande workflows met vertraging uit (in de praktijk om de 8–9 uur),
maar mailt je wel als een run mislukt. GitHub → **Settings → Secrets and
variables → Actions**:

- **Secret** `CRON_SECRET`: dezelfde waarde als in stap 6
- **Variable** `APP_URL`: `https://<adres uit stap 6>` (zonder `/` op het einde)

Test: **Actions → Process batches → Run workflow**. Een groene run zonder
waarschuwing betekent dat alles werkt.

## 8. Automatisch uitrollen vanuit GitHub

GitHub logt in bij Azure met een kortlevend token (OIDC). Er staat dus geen
wachtwoord van Azure in GitHub. In Cloud Shell:

```bash
SUB_ID=$(az account show --query id -o tsv)
TENANT_ID=$(az account show --query tenantId -o tsv)
APP_ID=$(az ad app create --display-name hcc-shop-github-deploy --query appId -o tsv)
az ad sp create --id $APP_ID
az ad app federated-credential create --id $APP_ID --parameters "{
  \"name\": \"github-main\",
  \"issuer\": \"https://token.actions.githubusercontent.com\",
  \"subject\": \"repo:$GH_OWNER/$GH_REPO:ref:refs/heads/main\",
  \"audiences\": [\"api://AzureADTokenExchange\"]
}"
az role assignment create --assignee $APP_ID --role Contributor \
  --scope $(az group show --name $RG --query id -o tsv)

echo "AZURE_CLIENT_ID=$APP_ID"
echo "AZURE_TENANT_ID=$TENANT_ID"
echo "AZURE_SUBSCRIPTION_ID=$SUB_ID"
```

Zet in GitHub → **Variables**: `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`,
`AZURE_SUBSCRIPTION_ID` (de drie waarden hierboven), `AZURE_RESOURCE_GROUP` =
`hcc-shop` en `AZURE_CONTAINER_APP` = `hcc-shop`.

De rol geldt alleen voor deze resource group. Vanaf nu gaat elke push naar
`main` vanzelf online (Actions → Deploy).

## 9. Stripe-webhook koppelen

Stripe Dashboard (eerst in **testmodus**) → **Developers → Webhooks → Add
endpoint**:

- URL: `https://<adres uit stap 6>/api/webhooks/stripe`
- Events: `payment_intent.amount_capturable_updated`,
  `payment_intent.payment_failed`, `payment_intent.canceled`

Kopieer de signing secret (`whsec_...`) en zet ze in Azure. Een gewijzigde secret
wordt pas actief na een herstart:

```bash
az containerapp secret set --name $APP --resource-group $RG \
  --secrets stripe-webhook-secret='<whsec_...>'
az containerapp revision restart --name $APP --resource-group $RG \
  --revision $(az containerapp revision list --name $APP --resource-group $RG \
    --query "[?properties.active].name | [0]" -o tsv)
```

## 10. Testen

- De shop, de kalender en de foto's laden op het Azure-adres.
- `/admin` vraagt het nieuwe wachtwoord; inloggen en uitloggen werken.
- Een testbestelling met Stripe-testkaart `4242 4242 4242 4242` komt in de admin
  als "geautoriseerd", en in Stripe onder Webhooks als geslaagde levering.
- **Actions → Process batches** is groen.

## 11. Beheer

- **Live logs:**
  `az containerapp logs show --name $APP --resource-group $RG --follow`
- **Een geheim wijzigen:** `az containerapp secret set ...` en daarna
  `revision restart` (zie stap 9).
- **Nieuwe versie:** push naar `main`. Start de nieuwe versie niet (bv. een
  ontbrekende variabele), dan blijft de vorige versie gewoon draaien.

## 12. Noodrem: automatisch stilleggen bij te hoge kosten

Azure kent bij betalen per gebruik geen harde limiet. Daarom staat er een
noodrem in de resource group `hcc-shop`:

| Onderdeel | Naam | Wat het doet |
|---|---|---|
| Budget | `hcc-shop-noodrem` | $5 per maand op de resource group; bij 100% werkelijke kosten: mail + action group |
| Action group | `hcc-shop-noodrem` | roept de webhook van het script aan |
| Automation-account | `hcc-shop-noodrem` | voert het script `noodrem` uit met een eigen identiteit (rol Contributor, alleen op `hcc-shop`) |
| Script (runbook) | `noodrem` | zet de actieve versie van de container app uit: geen verkeer, geen kosten |

- **Vertraging:** Azure levert kostendata 8–24 uur later aan; de rem grijpt
  dus pas daarna in. Met max. 1 kleine server blijft de overschrijding beperkt.
- **Shop weer aanzetten:** Portal → Container App `hcc-shop` → **Revisions** →
  laatste versie → **Activate**, of
  `az containerapp revision activate --name hcc-shop --resource-group hcc-shop --revision <naam>`.
  Een nieuwe push naar `main` maakt ook een nieuwe, actieve versie.
- **Bedrag wijzigen:** Portal → Cost Management → Budgets → bereik resource group
  `hcc-shop` → `hcc-shop-noodrem` → bedrag aanpassen.
- **De webhook verloopt op 31-10-2030.** Maak daarvoor een nieuwe webhook aan op
  het runbook `noodrem` en zet die in de action group.
- Daarnaast mailt het budget `hcc-shop-budget` op het hele account bij 50% en 100% van $5.

## Catalogus en productfoto's

- **Producten en kleuren** staan in `scripts/seed.ts`. Na een wijziging:
  `pnpm db:seed` (veilig op productie, maakt niets dubbel, verwijdert niets).
- **Productfoto's:** zet ze in `product-images/<product-slug>/<kleur>.jpg`
  (niet in git, bv. `product-images/afong-bib-shorts/clay.jpg`) en draai
  `pnpm products:images`. Ze komen in de Supabase-bucket `products`.
- **Prijzen: HCC maakt geen winst en geen verlies.** In `scripts/seed.ts`
  staat bij elk product de verkoopprijs: wat HCC per stuk moet ontvangen (bv.
  `defaultSellingPrice: 7000` voor €70). Die wordt vooraf ingevuld bij
  **Admin → Batches → Nieuwe batch**, waar je hem per bestelronde nog kan
  aanpassen. Daar kies je ook het minimumaantal (standaard 5, zoals Gobik
  vraagt).
  - Stripe rekent per kaart iets anders: gewone Europese kaart 1,5%, Britse
    kaart 2,5%, zakelijke Europese kaart 2,8%, niet-Europese kaart 3,15%,
    telkens + €0,25. In België mag je geen toeslag vragen voor een duurdere
    kaart, dus iedereen betaalt dezelfde **shopprijs**: de verkoopprijs plus de
    kosten van de duurste kaart (€70 wordt €72,54).
  - Zodra de batch bevestigd is en de kaarten afgeschreven zijn, leest de site
    per bestelling wat Stripe echt aanrekende en **stort hij het teveel
    automatisch terug** (bij een gewone Europese kaart €1,20 op €72,54). HCC
    houdt zo precies de verkoopprijs over. Lukt een terugstorting niet meteen,
    dan probeert de cron het elk uur opnieuw; dubbel terugstorten kan niet.
  - In **Admin → Batches → (batch)** zie je per bestelling de Stripe-kosten en
    wat er teruggestort is. De klant ziet het op zijn bestelpagina.
  - De tarieven staan in `lib/pricing.ts`. Verandert Stripe ze, pas ze daar aan.
- `pnpm db:seed:demo` maakt **nep**-bestellingen voor een aparte testdatabase en
  weigert te draaien zonder `ALLOW_DEMO_SEED=yes`. Nooit op productie.

## Een bestelronde en de e-mail naar HCC

Zo loopt een batch:

1. De admin opent een batch (product, kleur, maat, deadline van max. 6 dagen).
2. Klanten bestellen tot de deadline. Hun kaart wordt alleen geblokkeerd. Ook
   als het minimum al gehaald is, blijft de batch open, zodat meer mensen
   kunnen meedoen.
3. **Na de deadline** (binnen het uur, via de cron) beslist de site: minimum
   gehaald → alle kaarten afschrijven en het teveel aan Stripe-kosten
   terugstorten; anders → alle blokkeringen vrijgeven, niemand betaalt iets.
   Wil je niet wachten, dan kan je een batch ook zelf bevestigen of laten
   mislukken met de knoppen op de batchpagina in de admin.
4. Bij een bevestigde batch krijgt HCC een **e-mail** met wat er bij Gobik
   besteld moet worden en wie besteld heeft (als e-mail is ingesteld,
   hieronder). Het bestellen bij Gobik doe je zelf.

**E-mail instellen (gratis, via [Resend](https://resend.com)):**

1. Maak een account aan op resend.com met het e-mailadres dat de meldingen
   moet krijgen. Zonder eigen domein stuurt Resend alleen naar dat adres
   (vanaf `onboarding@resend.dev`), en dat volstaat voor deze melding.
2. **API Keys → Create API key** (rechten: *Sending access*). Kopieer de
   sleutel (`re_...`) naar je wachtwoordbeheerder; Resend toont hem maar één
   keer.
3. Zet de sleutel en het adres op de container app, en de URL voor de link
   naar de admin in de e-mail:

```bash
az containerapp secret set --name $APP --resource-group $RG \
  --secrets resend-api-key='<re_...>'
az containerapp update --name $APP --resource-group $RG \
  --set-env-vars RESEND_API_KEY=secretref:resend-api-key \
    NOTIFY_EMAIL='<adres van het Resend-account>' \
    APP_URL="https://$(az containerapp show --name $APP --resource-group $RG \
      --query properties.configuration.ingress.fqdn -o tsv)"
```

Meerdere ontvangers kan pas met een eigen domein (in Resend verifiëren, dan
`NOTIFY_EMAIL='a@...,b@...'` en `EMAIL_FROM='HCC Shop <shop@jullie-domein.be>'`).
Lukt een e-mail niet, dan probeert de cron het elk uur opnieuw; elke batch
krijgt er maar één.

## Voor je live gaat

- Stripe op **live**: `pk_live_...` als GitHub-variabele (en opnieuw uitrollen),
  `sk_live_...` en een live webhook (stap 9, in live-modus) als Azure-secrets.
- `SUPABASE_SERVICE_ROLE_KEY` hoort niet in productie; die is alleen nodig voor
  `pnpm photos:upload` en `pnpm products:images` op je eigen computer.

## Later: eigen domein

De domeinnaam zelf koop je bij een registrar (±€10 per jaar voor `.be`). Hou de
DNS bij de registrar (gratis); een DNS-zone in Azure kost geld.

1. Zet bij je registrar een `CNAME` van bv. `shop.jouwdomein.be` naar het
   Azure-adres uit stap 6, plus het `TXT`-record dat Azure vraagt
   (`asuid.shop...`). De CNAME moet **rechtstreeks** naar Azure wijzen, niet via
   een proxy zoals Cloudflare.
2. Koppel het domein en laat Azure gratis een certificaat aanmaken:

   ```bash
   az containerapp hostname add --hostname shop.jouwdomein.be \
     --name $APP --resource-group $RG
   az containerapp hostname bind --hostname shop.jouwdomein.be \
     --name $APP --resource-group $RG --environment $ENV_NAME \
     --validation-method CNAME
   ```

3. Pas `APP_URL` in GitHub en de webhook-URL in Stripe aan naar het nieuwe adres.

Voor een domein zonder `shop.` ervoor (bv. `jouwdomein.be`) gebruik je een
`A`-record; zie de Azure-documentatie "Custom domain names and free managed
certificates".
