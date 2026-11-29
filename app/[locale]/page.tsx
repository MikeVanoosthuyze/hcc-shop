import { getTranslations, getLocale } from "next-intl/server";
import Image from "next/image";
import { ArrowRight, MapPin, Bike, Trophy, Footprints, Waves } from "lucide-react";
import { Link } from "@/i18n/navigation";
import LocationMap from "@/components/shop/LocationMap";
import { PhotoMarquee } from "@/components/shop/PhotoMarquee";
import { SectionIndicator } from "@/components/shop/SectionIndicator";
import { photoUrl, SITE_PHOTOS } from "@/lib/photos";

const MEETING_LAT = 50.8482985;
const MEETING_LNG = 3.289545;
const MEETING_MAPS_URL = `https://www.google.com/maps/dir/?api=1&destination=${MEETING_LAT},${MEETING_LNG}`;
import { getUpcomingEvents, getTodaysEvent } from "@/lib/db/queries";
import { cn } from "@/lib/utils";
import type { EventType } from "@/lib/db/schema";
import { EVENT_TYPE_BADGE, EVENT_TYPE_LABEL_KEY } from "@/lib/event-types";

export const revalidate = 300;

const TYPE_META: Record<
  EventType,
  {
    icon: typeof Bike;
    labelKey: (typeof EVENT_TYPE_LABEL_KEY)[EventType];
    badgeClass: string;
  }
> = {
  cyclo: { icon: Bike, labelKey: EVENT_TYPE_LABEL_KEY.cyclo, badgeClass: EVENT_TYPE_BADGE.cyclo },
  race: { icon: Trophy, labelKey: EVENT_TYPE_LABEL_KEY.race, badgeClass: EVENT_TYPE_BADGE.race },
  run: { icon: Footprints, labelKey: EVENT_TYPE_LABEL_KEY.run, badgeClass: EVENT_TYPE_BADGE.run },
  triathlon: { icon: Waves, labelKey: EVENT_TYPE_LABEL_KEY.triathlon, badgeClass: EVENT_TYPE_BADGE.triathlon },
};

export default async function LandingPage() {
  const [t, locale, upcomingEvents, todaysEvent] = await Promise.all([
    getTranslations("Landing"),
    getLocale(),
    getUpcomingEvents(5),
    getTodaysEvent(),
  ]);

  const rules = [t("rule1"), t("rule2"), t("rule3"), t("rule4")];
  const dayFormatter = new Intl.DateTimeFormat(
    locale === "nl" ? "nl-BE" : "en-BE",
    { day: "2-digit" },
  );
  const monthShortFormatter = new Intl.DateTimeFormat(
    locale === "nl" ? "nl-BE" : "en-BE",
    { month: "short" },
  );
  const timeFormatter = new Intl.DateTimeFormat(
    locale === "nl" ? "nl-BE" : "en-BE",
    { hour: "2-digit", minute: "2-digit" },
  );

  const todaysMeta = todaysEvent ? TYPE_META[todaysEvent.type] : null;
  const TodayIcon = todaysMeta?.icon;

  const indicatorSections = [
    { id: "about", num: "01", label: t("navAbout") },
    { id: "meeting", num: "02", label: t("navMeeting") },
    { id: "events", num: "03", label: t("navEvents") },
    { id: "moments", num: "04", label: t("navMoments") },
    { id: "rules", num: "05", label: t("navRules") },
    { id: "closing", num: "06", label: t("navClosing") },
  ];

  return (
    <main className="min-h-screen bg-hcc-bg text-hcc-text">
      <SectionIndicator sections={indicatorSections} />
      {/* ─── HERO ─────────────────────────────────────────────────────── */}
      <section id="hero" className="relative overflow-hidden border-b border-hcc-border min-h-[calc(100vh-3.5rem)] flex flex-col">
        <Image
          src={photoUrl(SITE_PHOTOS.landingHero)}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-r from-hcc-bg/95 via-hcc-bg/60 to-hcc-bg/20" />
        <div className="absolute inset-0 bg-linear-to-t from-hcc-bg/60 via-transparent to-transparent" />

        {/*
          ════════════════════════════════════════════════════════════════════
          TODAY'S ACTIVITY — 3 DESIGN VARIANTS
          Comment out the 2 you don't want. Note: OPTION 1 and OPTION 3 both
          live on the right side of the hero — keep only one of them active.
          ════════════════════════════════════════════════════════════════════
        */}

        <div className="relative flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-16 md:py-20 flex flex-col justify-center">
          <p className="hcc-label mb-4 text-hcc-accent">2025 Collection</p>
          <h1 className="text-5xl md:text-7xl font-black uppercase tracking-widest leading-[0.95] mb-6">
            {t("heroTagline")}
          </h1>
          {todaysEvent && todaysMeta && TodayIcon && (
            <Link
              href="/calendar"
              aria-label={`${t("todayLabel")}: ${todaysEvent.title}`}
              className="group inline-flex items-center gap-3 self-start mb-8 px-4 py-2.5 rounded-full bg-hcc-accent/10 border border-hcc-accent/30 hover:bg-hcc-accent/20 hover:border-hcc-accent transition-colors max-w-full"
            >
              <span className="relative flex w-2 h-2 shrink-0">
                <span className="absolute inset-0 rounded-full bg-hcc-accent animate-ping opacity-75" />
                <span className="relative w-2 h-2 rounded-full bg-hcc-accent" />
              </span>
              <span className="flex items-baseline gap-2 text-xs uppercase tracking-widest font-bold text-hcc-accent shrink-0">
                {t("todayLabel")}
                <span className="text-hcc-muted tabular-nums">
                  {timeFormatter.format(new Date(todaysEvent.date))}
                </span>
              </span>
              <span className="hidden sm:inline text-hcc-border">·</span>
              <TodayIcon className="w-4 h-4 text-hcc-text shrink-0 hidden sm:inline" />
              <span className="text-xs uppercase tracking-wide font-bold text-hcc-text truncate min-w-0">
                {todaysEvent.title}
                {todaysEvent.distances && (
                  <span className="text-hcc-muted font-mono normal-case tracking-normal ml-2 hidden md:inline">
                    · {todaysEvent.distances}
                  </span>
                )}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-hcc-muted shrink-0 group-hover:text-hcc-accent group-hover:translate-x-0.5 transition-all" />
            </Link>
          )}
          <p className="text-base md:text-lg text-hcc-muted max-w-xl leading-relaxed mb-10">
            {t("heroSubtitle")}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/shop"
              className="hcc-btn-primary rounded-lg px-6 py-3 text-sm inline-flex items-center gap-2"
            >
              {t("heroCtaShop")}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/calendar"
              className="rounded-lg border border-hcc-border px-6 py-3 text-sm font-bold uppercase tracking-wide text-hcc-text hover:border-hcc-accent hover:text-hcc-accent transition-colors inline-flex items-center gap-2"
            >
              {t("heroCtaCalendar")}
            </Link>
          </div>
        </div>
      </section>

      {/* ─── ABOUT ────────────────────────────────────────────────────── */}
      <section id="about" className="relative border-b border-hcc-border overflow-hidden">
        <div className="grid md:grid-cols-2 min-h-150 md:min-h-175">
          {/* Content — anchored right of its column to align with max-w-6xl */}
          <div className="flex flex-col justify-center py-16 md:py-28 px-4 md:px-8 order-2 md:order-1">
            <div className="md:mx-auto md:max-w-xl w-full">
              <p className="font-mono text-sm text-hcc-accent tracking-widest mb-10">
                ////01
              </p>
              <span className="inline-block bg-hcc-accent text-hcc-bg px-3 py-1.5 text-xs font-bold uppercase tracking-widest rounded mb-4">
                {t("aboutLabel")}
              </span>
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-widest mb-8">
                *{t("aboutTitle")}*
              </h2>
              <div className="space-y-5 text-hcc-muted leading-relaxed text-base">
                <p>{t("aboutP1")}</p>
                <p>{t("aboutP2")}</p>
                <p>{t("aboutP3")}</p>
              </div>
            </div>
          </div>
          {/* Photo — bleeds to right edge of viewport */}
          <div className="relative min-h-100 md:min-h-full bg-hcc-elevated order-1 md:order-2 border-b md:border-b-0 md:border-l border-hcc-border">
            <Image
              src={photoUrl(SITE_PHOTOS.landingAbout)}
              alt=""
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* ─── MEETING POINT ───────────────────────────────────────────── */}
      <section id="meeting" className="relative border-b border-hcc-border bg-hcc-surface overflow-hidden">
        <div className="grid md:grid-cols-2 min-h-150 md:min-h-175">
          {/* Photo — bleeds to left edge of viewport */}
          <div className="relative min-h-100 md:min-h-full bg-hcc-elevated border-b md:border-b-0 md:border-r border-hcc-border">
            <Image
              src={photoUrl(SITE_PHOTOS.landingMeetingPoint)}
              alt=""
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
          {/* Content — title + location card with embedded map + Open in Maps */}
          <div className="flex flex-col justify-center py-16 md:py-28 px-4 md:px-8">
            <div className="md:mx-auto md:max-w-xl w-full">
              <p className="font-mono text-sm text-hcc-accent tracking-widest mb-10">
                ////02
              </p>
              <span className="inline-block bg-hcc-accent text-hcc-bg px-3 py-1.5 text-xs font-bold uppercase tracking-widest rounded mb-4">
                {t("meetingLabel")}
              </span>
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-widest mb-8">
                *{t("meetingTitle")}*
              </h2>
              <div className="space-y-4">
                <div className="overflow-hidden rounded-xl border border-hcc-border bg-hcc-bg">
                  <div className="flex items-start gap-3 p-5">
                    <MapPin className="w-5 h-5 text-hcc-accent shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-hcc-text uppercase tracking-wide">
                        {t("meetingLocation")}
                      </p>
                      <p className="text-sm text-hcc-muted mt-1">
                        {t("meetingNear")}
                      </p>
                    </div>
                  </div>
                  <LocationMap
                    lat={MEETING_LAT}
                    lng={MEETING_LNG}
                    className="h-56 w-full border-t border-hcc-border"
                  />
                  <a
                    href={MEETING_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 px-5 py-3.5 border-t border-hcc-border text-xs font-bold uppercase tracking-widest text-hcc-text hover:text-hcc-accent transition-colors"
                  >
                    {t("meetingOpenMaps")}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
                <p className="text-sm text-hcc-muted leading-relaxed">
                  {t("meetingInfo")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── UPCOMING EVENTS ─────────────────────────────────────────── */}
      <section id="events" className="border-b border-hcc-border">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-20 md:py-28">
          <div className="flex items-end justify-between flex-wrap gap-4 mb-10">
            <div>
              <span className="inline-block bg-hcc-accent text-hcc-bg px-3 py-1.5 text-xs font-bold uppercase tracking-widest rounded mb-4">
                {t("eventsLabel")}
              </span>
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-widest">
                *{t("eventsTitle")}*
              </h2>
            </div>
            <Link
              href="/calendar"
              className="hcc-label hover:text-hcc-accent transition-colors inline-flex items-center gap-1.5"
            >
              {t("eventsCtaAll")}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="text-hcc-muted">{t("eventsEmpty")}</p>
          ) : (
            <div
              className="overflow-x-auto -mx-4 md:-mx-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={{
                maskImage:
                  "linear-gradient(to right, transparent, black 4rem, black calc(100% - 4rem), transparent)",
                WebkitMaskImage:
                  "linear-gradient(to right, transparent, black 4rem, black calc(100% - 4rem), transparent)",
              }}
            >
              <div className="flex gap-4 px-4 md:px-8 snap-x snap-mandatory">
                {upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="group relative shrink-0 w-60 snap-start"
                  >
                    <Link
                      href="/calendar"
                      className="block rounded-xl border border-hcc-border bg-hcc-surface p-5 overflow-hidden"
                    >
                      <span
                        className={cn(
                          "absolute top-3 right-3 text-[10px] uppercase tracking-widest font-bold px-2 py-0.5 rounded-full",
                          TYPE_META[ev.type].badgeClass,
                        )}
                      >
                        {t(TYPE_META[ev.type].labelKey)}
                      </span>

                      <div className="flex items-baseline gap-2 mb-4">
                        <span className="text-4xl font-black text-hcc-text leading-none tabular-nums">
                          {dayFormatter.format(new Date(ev.date))}
                        </span>
                        <span className="text-xs uppercase font-bold text-hcc-accent tracking-wide">
                          {monthShortFormatter
                            .format(new Date(ev.date))
                            .replace(".", "")}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold uppercase tracking-wide text-hcc-text leading-tight mb-2 line-clamp-2 min-h-10">
                        {ev.title}
                        {ev.isTentative && (
                          <span className="text-hcc-accent ml-1">*</span>
                        )}
                      </h3>

                      {ev.distances && (
                        <p className="text-[11px] text-hcc-muted font-mono line-clamp-1">
                          {ev.distances}
                        </p>
                      )}
                    </Link>

                    {/* Animated salmon stroke that traces around the card on hover */}
                    <svg
                      aria-hidden
                      className="absolute inset-0 w-full h-full pointer-events-none text-hcc-accent"
                    >
                      <rect
                        x="1"
                        y="1"
                        width="calc(100% - 2px)"
                        height="calc(100% - 2px)"
                        rx="11"
                        ry="11"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        pathLength={100}
                        strokeDasharray="100"
                        strokeDashoffset={100}
                        className="transition-[stroke-dashoffset] duration-700 ease-out group-hover:[stroke-dashoffset:0]"
                      />
                    </svg>
                  </div>
                ))}
                {/* Spacer for fade clearance */}
                <div className="shrink-0 w-2" aria-hidden />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ─── PHOTO MARQUEE ───────────────────────────────────────────── */}
      <PhotoMarquee id="moments" />

      {/* ─── HOUSERULES ───────────────────────────────────────────────── */}
      <section id="rules" className="border-b border-hcc-border">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-20 md:py-28 grid md:grid-cols-[1fr_2fr] gap-12">
          <div>
            <span className="inline-block bg-hcc-accent text-hcc-bg px-3 py-1.5 text-xs font-bold uppercase tracking-widest rounded mb-4">
              {t("rulesLabel")}
            </span>
            <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-widest">
              *{t("rulesTitle")}*
            </h2>
          </div>
          <ul className="space-y-4">
            {rules.map((rule, i) => (
              <li
                key={i}
                className="flex gap-4 border-b border-hcc-border pb-4 last:border-0"
              >
                <span className="font-mono text-hcc-accent text-sm tabular-nums shrink-0 pt-0.5">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="text-hcc-muted leading-relaxed">{rule}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ─── CLOSING ──────────────────────────────────────────────────── */}
      <section id="closing" className="relative overflow-hidden">
        <Image
          src={photoUrl(SITE_PHOTOS.landingClosing)}
          alt=""
          fill
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-hcc-bg/70" />
        <div className="absolute inset-0 bg-linear-to-t from-hcc-bg via-transparent to-hcc-bg" />
        <div className="relative max-w-3xl mx-auto px-4 md:px-8 py-24 md:py-32 text-center">
          <p className="hcc-label mb-3 text-hcc-accent">////HCC</p>
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-widest mb-4">
            {t("closingTitle")}
          </h2>
          <p className="text-hcc-muted mb-10 max-w-md mx-auto">
            {t("closingBody")}
          </p>
          <Link
            href="/shop"
            className="hcc-btn-primary rounded-lg px-8 py-3.5 text-sm inline-flex items-center gap-2"
          >
            {t("closingCta")}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
