"use client"

import type { ReactNode } from "react"
import { AssumptionSettings } from "@/components/assumption-settings"
import { PageContainer } from "@/components/page-container"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DEFAULT_ASSUMPTIONS } from "@/lib/wbgt-assumptions"
import { WBGT_SAMPLES, sampleWbgt } from "@/lib/wbgt-samples"
import { WBGT_ZONES, type WBGTZoneDefinition } from "@/lib/weather-utils"

const example = WBGT_SAMPLES[0]
const exampleResult = sampleWbgt(example, DEFAULT_ASSUMPTIONS)

const COMPONENTS = [
  {
    name: "Natural wet bulb",
    weight: 0.7,
    value: exampleResult.wetBulbTemp,
    color: "#1d4ed8",
    text: "A thermometer in a wet cotton wick, out in the sun and wind. It shows how well sweat can cool you, so it rises with humidity.",
  },
  {
    name: "Black globe",
    weight: 0.2,
    value: exampleResult.globeTemp,
    color: "#b45309",
    text: "A thermometer inside a black sphere. It shows how much heat you take on from the sun, less what the wind carries away.",
  },
  {
    name: "Air temperature",
    weight: 0.1,
    value: example.params.temperature,
    color: "#4b5563",
    text: "The ordinary shade temperature in a weather report.",
  },
]

const FIXED_ASSUMPTIONS = [
  {
    name: "Globe size",
    text: "150 mm, the ISO 7243 standard. The papers behind our method use a 50 mm globe, which would read about 1 °C lower WBGT in strong sun.",
  },
  {
    name: "Air pressure",
    text: "Sea level everywhere. At 1,000 m the difference is under 0.1 °C.",
  },
  {
    name: "Ground temperature",
    text: "The ground is taken to be as warm as the air. Sun-baked road is hotter, so real WBGT over it can be higher.",
  },
  {
    name: "Wet bulb limit",
    text: "The wet bulb is never allowed above air temperature. In strong sun and very humid air it can go slightly higher, so we may read a little low.",
  },
]

const SOURCES = [
  {
    href: "https://doi.org/10.1029/2024GH001068",
    title: "Kong & Huber (2024), A New, Zero-Iteration Analytic Implementation of Wet-Bulb Globe Temperature, GeoHealth",
    note: "the equations we use",
  },
  {
    href: "https://doi.org/10.1080/15459620802310770",
    title:
      "Liljegren et al. (2008), Modeling the Wet Bulb Globe Temperature Using Standard Meteorological Measurements, Journal of Occupational and Environmental Hygiene",
    note: "the full model it simplifies",
  },
]

function zoneRange({ min, max }: WBGTZoneDefinition): string {
  if (!Number.isFinite(min)) return `Below ${max}°`
  if (!Number.isFinite(max)) return `${min}° and above`
  return `${min}° to ${max}°`
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm leading-relaxed">{children}</CardContent>
    </Card>
  )
}

export default function AboutPage() {
  return (
    <PageContainer title="About" description="What WBGT is, how we estimate it, and what we assume">
      <div className="space-y-6">
        <Section title="What WBGT is">
          <p className="max-w-prose">
            Wet bulb globe temperature (WBGT) combines temperature, humidity, sun and wind into one measure of heat
            stress. It is given in °C but is not an air temperature: a WBGT of 29° is much harder going than a 29° day.
          </p>

          <div>
            <div className="flex h-7 overflow-hidden rounded-md text-xs font-semibold text-white" aria-hidden="true">
              {COMPONENTS.map(c => (
                <div
                  key={c.name}
                  className="flex items-center justify-center"
                  style={{ width: `${c.weight * 100}%`, backgroundColor: c.color }}
                >
                  {c.weight * 100}%
                </div>
              ))}
            </div>
            <dl className="mt-3 grid gap-4 md:grid-cols-3">
              {COMPONENTS.map(c => (
                <div key={c.name}>
                  <dt className="font-semibold" style={{ color: c.color }}>
                    {c.name}, {c.weight * 100}%
                  </dt>
                  <dd className="mt-1 text-muted-foreground">{c.text}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h3 className="font-semibold">Zones</h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {WBGT_ZONES.map(zone => (
                <li
                  key={zone.level}
                  className="rounded-lg px-3 py-2"
                  style={{ backgroundColor: zone.bg, color: zone.text }}
                >
                  <div className="font-semibold">{zone.label}</div>
                  <div>{zoneRange(zone)}</div>
                </li>
              ))}
            </ul>
            <p className="mt-2 max-w-prose text-muted-foreground">
              These come from personal running experience, not from a published heat-safety standard.
            </p>
          </div>
        </Section>

        <Section title="How we estimate it">
          <p className="max-w-prose">
            Almost no weather station measures WBGT, so we calculate what the instruments would read from ordinary
            weather data.
          </p>
          <ol className="max-w-prose list-decimal space-y-2 pl-5">
            <li>
              <strong>Collect the weather.</strong> Forecasts use temperature, humidity and wind from the Bureau of
              Meteorology, or the average of the models you have switched on. Observations use the nearest Bureau
              station.
            </li>
            <li>
              <strong>Add the sunlight.</strong> Forecast sunlight comes from Open-Meteo. Observed sunlight comes from
              satellite, then from a ground sensor within 30 km in NSW, then from the forecast. We use both the total
              and how much is direct sun rather than light scattered by sky and cloud.
            </li>
            <li>
              <strong>Work out the sun&rsquo;s height</strong> for the place and time, which sets how direct sun strikes
              the globe and wick.
            </li>
            <li>
              <strong>Balance the heat.</strong> For the globe and the wet wick, we find the temperature at which heat
              gained from sun and surroundings equals heat lost to wind, evaporation and radiation.
            </li>
            <li>
              <strong>Combine them</strong> in the 70/20/10 mix above.
            </li>
          </ol>

          <div className="rounded-lg bg-muted p-4">
            <h3 className="font-semibold">Worked example: {example.name.toLowerCase()}</h3>
            <p className="mt-1 text-muted-foreground">{example.summary}</p>
            <p className="mt-2 tabular-nums">
              {COMPONENTS.map((c, i) => (
                <span key={c.name}>
                  {i > 0 && " + "}
                  <span className="whitespace-nowrap">
                    {c.weight} × <span style={{ color: c.color }}>{c.value.toFixed(1)}°</span>
                  </span>
                </span>
              ))}{" "}
              = <strong className="whitespace-nowrap">{exampleResult.wbgt.toFixed(1)}° WBGT</strong>
            </p>
          </div>

          <p className="max-w-prose">
            A reading that is missing is left blank, and so is its WBGT. The one exception is the Now card: observed
            sunlight often arrives late, so forecast sunlight fills the gap and the card says so.
          </p>
        </Section>

        <AssumptionSettings />

        <Section title="Assumptions that stay fixed">
          <dl className="grid gap-4 md:grid-cols-2">
            {FIXED_ASSUMPTIONS.map(a => (
              <div key={a.name}>
                <dt className="font-semibold">{a.name}</dt>
                <dd className="mt-1 text-muted-foreground">{a.text}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="How far to trust it">
          <ul className="max-w-prose list-disc space-y-2 pl-5">
            <li>
              The method stays within 1 °C of the full Liljegren model in 99% of cases across 93% of the world&rsquo;s
              land, and that model is typically within about 1 °C of real instruments. Errors in the forecast itself
              come on top.
            </li>
            <li>It describes a general area at a point in time, not your street or the next cloud.</li>
            <li>It knows nothing about you: effort, clothing, fitness, hydration and heat acclimatisation all matter.</li>
          </ul>
          <div>
            <h3 className="font-semibold">Sources</h3>
            <ul className="mt-2 max-w-prose space-y-2">
              {SOURCES.map(s => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                    {s.title}
                  </a>
                  <span className="text-muted-foreground">: {s.note}</span>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      </div>
    </PageContainer>
  )
}
