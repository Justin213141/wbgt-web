import type { ReactNode } from "react"
import { Equation, Tex } from "@/components/equation"
import { DEFAULT_ASSUMPTIONS } from "@/lib/wbgt-assumptions"

const { sunExposure, minWindSpeed, groundAlbedo, windExponent } = DEFAULT_ASSUMPTIONS

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-t pt-4">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  )
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="max-w-prose text-muted-foreground">{children}</p>
)

/**
 * The equations behind every WBGT in the app, in the order lib/kong-wbgt.ts evaluates them.
 * The constants are written out here, so change them together with that file.
 */
export function WbgtMethod() {
  return (
    <div className="space-y-5">
      <p className="max-w-prose">
        We use the zero-iteration form of the Liljegren model by Kong &amp; Huber (2024). Each instrument&rsquo;s energy
        balance is linearised about air temperature, so globe and wet bulb temperature come out in closed form.
        Temperatures are <Tex>{"T"}</Tex> in °C and <Tex>{"T_K = T_a + 273.15"}</Tex> in kelvin; fluxes are in W/m².
      </p>

      <Step title="1. Inputs">
        <Note>
          Air temperature <Tex>{"T_a"}</Tex>, relative humidity <Tex>{"RH"}</Tex> (%), 10 m wind{" "}
          <Tex>{"u_{10}"}</Tex> (m/s), and total, direct and diffuse shortwave on a horizontal surface,{" "}
          <Tex>{"S_{\\text{in}}, S_{\\text{dir}}, S_{\\text{dif}}"}</Tex>. Forecasts take weather from the Bureau of
          Meteorology and sunlight from Open-Meteo. With several models on, the inputs are averaged first and WBGT is
          calculated once from the averages. Observations use the nearest Bureau station, with sunlight from satellite,
          then a ground sensor within 30 km in NSW, then the forecast.
        </Note>
        <Equation number={1}>{["e_s(T) = 610.94\\,\\exp\\!\\left(\\frac{17.625\\,T}{T + 243.04}\\right)", "e_a = \\frac{RH}{100}\\,e_s(T_a) \\quad [\\text{Pa}]"]}</Equation>
        <Equation number={2}>{"u = \\max\\!\\left(u_{10}\\left(\\tfrac{2}{10}\\right)^{p},\\; u_{\\min},\\; 0.13\\right)"}</Equation>
        <Note>
          Wind is scaled to 2 m. Standard values: shelter exponent <Tex>{`p = ${windExponent}`}</Tex>, minimum wind{" "}
          <Tex>{`u_{\\min} = ${minWindSpeed}`}</Tex> m/s.
        </Note>
      </Step>

      <Step title="2. Sun position">
        <Equation number={3}>{"\\cos\\theta = \\sin\\varphi\\,\\sin\\delta + \\cos\\varphi\\,\\cos\\delta\\,\\cos H"}</Equation>
        <Equation number={4}>{"H = \\frac{60\\,t_{\\text{UTC}} + E + 4\\lambda}{4} - 180^\\circ"}</Equation>
        <Note>
          <Tex>{"\\theta"}</Tex> is the solar zenith angle, <Tex>{"\\varphi, \\lambda"}</Tex> latitude and longitude in
          degrees, and <Tex>{"t_{\\text{UTC}}"}</Tex> the time in hours. Declination <Tex>{"\\delta"}</Tex> and the
          equation of time <Tex>{"E"}</Tex> (minutes) come from the NOAA Solar Calculator series.
        </Note>
      </Step>

      <Step title="3. Radiation reaching the instruments">
        <Equation number={5}>{["S = s\\,S_{\\text{in}}", "f = \\frac{S_{\\text{dir}}}{S_{\\text{dir}} + S_{\\text{dif}}}"]}</Equation>
        <Equation number={6}>{["\\varepsilon_a = 0.575\\left(\\frac{e_a}{100}\\right)^{0.143}", "R_L = -\\tfrac{1}{2}\\,\\varepsilon\\,(1 - \\varepsilon_a)\\,\\sigma T_K^4"]}</Equation>
        <Note>
          <Tex>{"s"}</Tex> is sun exposure (standard <Tex>{`${sunExposure}`}</Tex>) and <Tex>{"f"}</Tex> the direct-beam
          fraction. Without a direct/diffuse split, <Tex>{"f = 0.9\\cos\\theta"}</Tex>, held between 0.3 and 0.85. For{" "}
          <Tex>{"\\theta \\ge 85^\\circ"}</Tex> all light counts as diffuse (<Tex>{"f = 0"}</Tex>), and beyond 90°{" "}
          <Tex>{"S = 0"}</Tex>. <Tex>{"R_L"}</Tex> is net longwave for a body at air temperature between sky and ground,
          with the ground also at air temperature; <Tex>{"\\varepsilon = 0.95"}</Tex> for globe and wick, and{" "}
          <Tex>{"\\sigma = 5.67 \\times 10^{-8}"}</Tex>.
        </Note>
      </Step>

      <Step title="4. Air properties">
        <Equation number={7}>{["\\rho = \\frac{P}{287.05\\,T_K}", "\\mu = 1.73 \\times 10^{-5}\\left(\\frac{T_K}{273.15}\\right)^{1.5}\\frac{383.55}{T_K + 110.4}"]}</Equation>
        <Equation number={8}>{["k = 0.02411 + 7.73 \\times 10^{-5}\\,T_a", "Pr = \\frac{1005\\,\\mu}{k}", "Sc = 0.60"]}</Equation>
        <Equation number={9}>{["h_r = 4\\,\\varepsilon\\,\\sigma T_K^3", "Re_x = \\frac{\\rho\\,u\\,x}{\\mu}"]}</Equation>
        <Note>
          Density, viscosity and conductivity of air at <Tex>{"P = 101\\,325"}</Tex> Pa.{" "}
          <Tex>{"h_r"}</Tex> is the linearised radiative coefficient, shared by globe and wick, and{" "}
          <Tex>{"Re_x"}</Tex> the Reynolds number for diameter <Tex>{"x"}</Tex>.
        </Note>
      </Step>

      <Step title="5. Globe temperature">
        <Equation number={10}>{"S_g = \\tfrac{1}{2}(1 - \\alpha_g)\\,S\\left[(1 - f) + \\frac{f}{2\\cos\\theta} + \\alpha_s\\right]"}</Equation>
        <Equation number={11}>{"h_{c,g} = \\frac{k}{D}\\left(2 + 0.6\\,Re_D^{1/2}\\,Pr^{1/3}\\right)"}</Equation>
        <Equation number={12}>{"T_g = T_a + \\frac{S_g + R_L}{h_{c,g} + h_r}"}</Equation>
        <Note>
          The three terms in (10) are diffuse sky, direct beam and light reflected from the ground. Globe diameter{" "}
          <Tex>{"D = 0.15"}</Tex> m, globe albedo <Tex>{"\\alpha_g = 0.05"}</Tex>, ground albedo{" "}
          <Tex>{`\\alpha_s = ${groundAlbedo}`}</Tex> as standard.
        </Note>
      </Step>

      <Step title="6. Natural wet bulb temperature">
        <Equation number={13}>{"S_w = (1 - \\alpha_w)\\,S\\left[\\left(1 + \\frac{d}{4L}\\right)(1 - f) + \\left(\\frac{\\tan\\theta}{\\pi} + \\frac{d}{4L}\\right)f + \\alpha_s\\right]"}</Equation>
        <Equation number={14}>{["h_{c,w} = 0.281\\,\\frac{k}{d}\\,Re_d^{0.6}\\,Pr^{1/3}", "\\beta = 0.281\\,\\frac{M_w}{M_a}\\,\\frac{L_v\\,\\mu}{P\\,d}\\,Re_d^{0.6}\\,Sc^{-2/3}"]}</Equation>
        <Equation number={15}>{["h_e = \\beta\\,\\left.\\frac{d e_s}{d T}\\right|_{(T_a + T_w)/2}", "\\frac{d e_s}{d T} = \\frac{17.625 \\times 243.04}{(T + 243.04)^2}\\,e_s(T)"]}</Equation>
        <Equation number={16}>{"T_{nw} = T_a + \\frac{S_w + R_L - \\beta\\,\\left(e_s(T_a) - e_a\\right)}{h_{c,w} + h_r + h_e}"}</Equation>
        <Note>
          The wick is a cylinder with <Tex>{"d = 7"}</Tex> mm, <Tex>{"L = 25.4"}</Tex> mm and albedo{" "}
          <Tex>{"\\alpha_w = 0.4"}</Tex>. <Tex>{"\\beta"}</Tex> converts a vapour pressure difference to evaporative heat
          loss, with <Tex>{"M_w / M_a = 18.015 / 28.97"}</Tex> and{" "}
          <Tex>{"L_v = 2.453 \\times 10^6"}</Tex> J/kg. <Tex>{"T_w"}</Tex> is Stull&rsquo;s (2011) psychrometric wet bulb,
          used only to choose the temperature for the slope in (15). The result is kept between dew point and air
          temperature.
        </Note>
      </Step>

      <Step title="7. WBGT">
        <Equation number={17}>{"\\text{WBGT} = 0.7\\,T_{nw} + 0.2\\,T_g + 0.1\\,T_a"}</Equation>
      </Step>
    </div>
  )
}
