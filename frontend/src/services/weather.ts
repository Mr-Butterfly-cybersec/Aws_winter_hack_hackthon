/**
 * Open-Meteo live Weather & Geocoding + CPCB India Air Quality API (api.dharun.dev)
 * Docs:
 *  - https://open-meteo.com/en/docs
 *  - https://api.dharun.dev/docs/air-quality
 *
 * Free public APIs — no API key required, CORS-enabled (`Access-Control-Allow-Origin: *`).
 */

export interface SavedWeatherLocation {
  city: string
  country?: string
  latitude: number
  longitude: number
}

const WEATHER_LOCATION_KEY = 'ash_weather_location_v1'
const WINTER_CITY_KEY = 'ash_winter_city_v1'

export function loadSavedWeatherLocation(): SavedWeatherLocation | null {
  try {
    const raw = localStorage.getItem(WEATHER_LOCATION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<SavedWeatherLocation>
    if (
      parsed &&
      typeof parsed.city === 'string' &&
      Number.isFinite(Number(parsed.latitude)) &&
      Number.isFinite(Number(parsed.longitude))
    ) {
      return {
        city: parsed.city,
        country: typeof parsed.country === 'string' ? parsed.country : undefined,
        latitude: Number(parsed.latitude),
        longitude: Number(parsed.longitude),
      }
    }
  } catch {
    // ignore storage errors
  }
  return null
}

export function saveWeatherLocation(loc: SavedWeatherLocation): void {
  try {
    localStorage.setItem(WEATHER_LOCATION_KEY, JSON.stringify(loc))
    localStorage.setItem(WINTER_CITY_KEY, loc.city)
  } catch {
    // ignore storage errors
  }
}

export interface PollutantReading {
  min?: number
  max?: number
  avg?: number
}

export interface CpcbPollutants {
  pm25?: PollutantReading
  pm10?: PollutantReading
  no2?: PollutantReading
  so2?: PollutantReading
  co?: PollutantReading
  ozone?: PollutantReading
  nh3?: PollutantReading
}

export interface LiveWeatherSnapshot {
  city: string
  country?: string
  latitude: number
  longitude: number
  temperatureC: number
  apparentTemperatureC: number
  humidityPct: number
  windKmh: number
  weatherCode: number
  weatherLabel: string
  weatherLabelHi: string
  minTempC?: number
  maxTempC?: number
  pm25?: number
  pm10?: number
  usAqi?: number
  // CPCB India API (api.dharun.dev) fields
  aqiSource?: 'CPCB (api.dharun.dev)' | 'Open-Meteo'
  cpcbStation?: string
  cpcbCategory?: string
  dominantPollutant?: string
  cpcbUpdated?: string
  pollutants?: CpcbPollutants
  fetchedAt: string
}

const WMO_LABELS: Record<number, { en: string; hi: string }> = {
  0: { en: 'Clear sky', hi: 'साफ़ आसमान' },
  1: { en: 'Mainly clear', hi: 'अधिकतर साफ़' },
  2: { en: 'Partly cloudy', hi: 'आंशिक बादल' },
  3: { en: 'Overcast', hi: 'घने बादल' },
  45: { en: 'Fog', hi: 'कोहरा' },
  48: { en: 'Depositing rime fog', hi: 'घना कोहरा' },
  51: { en: 'Light drizzle', hi: 'हल्की बूँदाबाँदी' },
  53: { en: 'Moderate drizzle', hi: 'मध्यम बूँदाबाँदी' },
  55: { en: 'Dense drizzle', hi: 'तेज़ बूँदाबाँदी' },
  61: { en: 'Slight rain', hi: 'हल्की बारिश' },
  63: { en: 'Moderate rain', hi: 'मध्यम बारिश' },
  65: { en: 'Heavy rain', hi: 'तेज़ बारिश' },
  71: { en: 'Slight snow', hi: 'हल्की बर्फ़बारी' },
  73: { en: 'Moderate snow', hi: 'मध्यम बर्फ़बारी' },
  75: { en: 'Heavy snow', hi: 'भारी बर्फ़बारी' },
  80: { en: 'Rain showers', hi: 'बारिश की बौछार' },
  95: { en: 'Thunderstorm', hi: 'आँधी-तूफ़ान' },
}

export function describeWeatherCode(code: number): { en: string; hi: string } {
  return WMO_LABELS[code] || { en: 'Variable conditions', hi: 'बदलता मौसम' }
}

export async function geocodeCity(cityName: string): Promise<{
  name: string
  country?: string
  latitude: number
  longitude: number
}> {
  const q = cityName.trim()
  if (!q) throw new Error('Enter a city name.')
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=en`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`)
  const data = await res.json()
  const hit = data?.results?.[0]
  if (!hit) throw new Error(`City "${q}" not found. Try a nearby city name.`)
  return {
    name: hit.name,
    country: hit.country,
    latitude: hit.latitude,
    longitude: hit.longitude,
  }
}

function normalizeReading(raw: unknown): PollutantReading | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const avg = Number.isFinite(Number(o.avg)) && o.avg !== null ? Math.round(Number(o.avg)) : undefined
  const min = Number.isFinite(Number(o.min)) && o.min !== null ? Math.round(Number(o.min)) : undefined
  const max = Number.isFinite(Number(o.max)) && o.max !== null ? Math.round(Number(o.max)) : undefined
  if (avg === undefined && min === undefined && max === undefined) return undefined
  return { min, max, avg }
}

interface CpcbResult {
  station?: string
  aqi?: number
  category?: string
  dominantPollutant?: string
  updated?: string
  pollutants?: CpcbPollutants
}

async function fetchCpcbAirQuality(latitude: number, longitude: number, city: string): Promise<CpcbResult | null> {
  // Prefer ?near=lat,lon (works for any Indian coordinate); fall back to ?city=
  const attempts = [
    `https://api.dharun.dev/v1/air-quality?near=${latitude},${longitude}`,
    `https://api.dharun.dev/v1/air-quality?city=${encodeURIComponent(city)}`,
  ]
  for (const url of attempts) {
    try {
      const res = await fetch(url)
      if (!res.ok) continue
      const json = await res.json()
      const stations = Array.isArray(json?.data) ? json.data : []
      // Pick first station that has a valid numeric AQI
      const best = stations.find((s: Record<string, unknown>) => Number.isFinite(Number(s?.aqi)) && s?.aqi !== null)
      if (!best) continue
      const p = (best.pollutants || {}) as Record<string, unknown>
      const pollutants: CpcbPollutants = {
        pm25: normalizeReading(p['PM2.5']),
        pm10: normalizeReading(p.PM10),
        no2: normalizeReading(p.NO2),
        so2: normalizeReading(p.SO2),
        co: normalizeReading(p.CO),
        ozone: normalizeReading(p.OZONE),
        nh3: normalizeReading(p.NH3),
      }
      return {
        station: typeof best.station === 'string' ? best.station : undefined,
        aqi: Math.round(Number(best.aqi)),
        category: typeof best.category === 'string' ? best.category : undefined,
        dominantPollutant: typeof best.main_pollutant === 'string' ? best.main_pollutant : undefined,
        updated: typeof best.updated === 'string' ? best.updated : undefined,
        pollutants,
      }
    } catch {
      // try next URL
    }
  }
  return null
}

export async function fetchLiveWeatherAndAqi(params: {
  latitude: number
  longitude: number
  city: string
  country?: string
}): Promise<LiveWeatherSnapshot> {
  const { latitude, longitude, city, country } = params
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code` +
    `&daily=temperature_2m_min,temperature_2m_max&timezone=auto&forecast_days=1`
  const openMeteoAqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}` +
    `&current=pm10,pm2_5,us_aqi`

  const [weatherRes, cpcb, omAqiRes] = await Promise.all([
    fetch(weatherUrl),
    fetchCpcbAirQuality(latitude, longitude, city),
    fetch(openMeteoAqiUrl).catch(() => null),
  ])

  if (!weatherRes.ok) {
    throw new Error(`Open-Meteo weather failed (${weatherRes.status})`)
  }
  const wData = await weatherRes.json()
  const curr = wData?.current || {}
  const daily = wData?.daily || {}

  let pm25: number | undefined = cpcb?.pollutants?.pm25?.avg
  let pm10: number | undefined = cpcb?.pollutants?.pm10?.avg
  let usAqi: number | undefined = cpcb?.aqi
  let aqiSource: LiveWeatherSnapshot['aqiSource'] = cpcb ? 'CPCB (api.dharun.dev)' : undefined

  if (usAqi === undefined && omAqiRes && omAqiRes.ok) {
    const aData = await omAqiRes.json().catch(() => null)
    const ac = aData?.current || {}
    if (Number.isFinite(Number(ac.pm_2_5))) pm25 = Math.round(Number(ac.pm_2_5))
    if (Number.isFinite(Number(ac.pm10))) pm10 = Math.round(Number(ac.pm10))
    if (Number.isFinite(Number(ac.us_aqi))) {
      usAqi = Math.round(Number(ac.us_aqi))
      aqiSource = 'Open-Meteo'
    }
  }

  const code = Number(curr.weather_code ?? 0)
  const label = describeWeatherCode(code)
  return {
    city,
    country,
    latitude,
    longitude,
    temperatureC: Math.round(Number(curr.temperature_2m ?? 0) * 10) / 10,
    apparentTemperatureC: Math.round(Number(curr.apparent_temperature ?? curr.temperature_2m ?? 0) * 10) / 10,
    humidityPct: Math.round(Number(curr.relative_humidity_2m ?? 0)),
    windKmh: Math.round(Number(curr.wind_speed_10m ?? 0)),
    weatherCode: code,
    weatherLabel: label.en,
    weatherLabelHi: label.hi,
    minTempC:
      Array.isArray(daily.temperature_2m_min) && Number.isFinite(Number(daily.temperature_2m_min[0]))
        ? Math.round(Number(daily.temperature_2m_min[0]) * 10) / 10
        : undefined,
    maxTempC:
      Array.isArray(daily.temperature_2m_max) && Number.isFinite(Number(daily.temperature_2m_max[0]))
        ? Math.round(Number(daily.temperature_2m_max[0]) * 10) / 10
        : undefined,
    pm25,
    pm10,
    usAqi,
    aqiSource,
    cpcbStation: cpcb?.station,
    cpcbCategory: cpcb?.category,
    dominantPollutant: cpcb?.dominantPollutant,
    cpcbUpdated: cpcb?.updated,
    pollutants: cpcb?.pollutants,
    fetchedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  }
}

export interface PollutantAlertItem {
  id: string
  pollutant: string
  value: number
  severity: 'caution' | 'urgent'
  titleEn: string
  titleHi: string
  adviceEn: string
  adviceHi: string
}

/**
 * Generates tailored pollution alerts for elderly, respiratory, cardiac & sick patients
 * from CPCB pollutant sub-indices (api.dharun.dev) or Open-Meteo PM readings.
 */
export function buildPollutionAlerts(weather: LiveWeatherSnapshot | null): PollutantAlertItem[] {
  if (!weather) return []
  const alerts: PollutantAlertItem[] = []
  const pm25 = weather.pollutants?.pm25?.avg ?? weather.pm25
  const pm10 = weather.pollutants?.pm10?.avg ?? weather.pm10
  const no2 = weather.pollutants?.no2?.avg
  const ozone = weather.pollutants?.ozone?.avg
  const so2 = weather.pollutants?.so2?.avg
  const co = weather.pollutants?.co?.avg

  if (pm25 !== undefined && pm25 >= 100) {
    const urgent = pm25 >= 200
    alerts.push({
      id: 'pol-pm25',
      pollutant: 'PM2.5',
      value: pm25,
      severity: urgent ? 'urgent' : 'caution',
      titleEn: urgent ? 'Very high PM2.5 — fine dust danger' : 'Elevated PM2.5 fine particles',
      titleHi: urgent ? 'अत्यधिक PM2.5 — सूक्ष्म कणों का खतरा' : 'बढ़ा हुआ PM2.5 प्रदूषण',
      adviceEn:
        'Elders, asthma/COPD & heart patients: stay indoors, run air purifier if available, keep rescue inhaler close, and wear a tight N95 mask if stepping out.',
      adviceHi:
        'बुज़ुर्ग, अस्थमा/COPD और हृदय रोगी: घर के अंदर रहें, एयर प्यूरीफायर चलाएँ, इन्हेलर पास रखें और बाहर निकलते समय N95 मास्क अवश्य पहनें।',
    })
  }
  if (pm10 !== undefined && pm10 >= 150) {
    alerts.push({
      id: 'pol-pm10',
      pollutant: 'PM10',
      value: pm10,
      severity: pm10 >= 250 ? 'urgent' : 'caution',
      titleEn: 'High PM10 dust load',
      titleHi: 'अधिक PM10 धूल कण',
      adviceEn:
        'Keep windows closed during traffic peaks; rinse eyes and nose with clean lukewarm water after outdoor exposure.',
      adviceHi:
        'ट्रैफिक के समय खिड़कियाँ बंद रखें; बाहर से आने पर आँख व नाक को साफ गुनगुने पानी से धोएँ।',
    })
  }
  if (no2 !== undefined && no2 >= 80) {
    alerts.push({
      id: 'pol-no2',
      pollutant: 'NO₂',
      value: no2,
      severity: no2 >= 180 ? 'urgent' : 'caution',
      titleEn: 'Elevated NO₂ traffic exhaust',
      titleHi: 'बढ़ी हुई NO₂ वाहन गैस',
      adviceEn:
        'Avoid walking near busy roads; NO₂ triggers airway inflammation in asthma and sick elderly patients.',
      adviceHi:
        'भीड़भाड़ वाली सड़कों के पास न टहलें; NO₂ अस्थमा और बुज़ुर्ग रोगियों में श्वसन जलन बढ़ाती है।',
    })
  }
  if (ozone !== undefined && ozone >= 100) {
    alerts.push({
      id: 'pol-ozone',
      pollutant: 'O₃',
      value: ozone,
      severity: ozone >= 168 ? 'urgent' : 'caution',
      titleEn: 'High ground-level Ozone',
      titleHi: 'उच्च ओज़ोन (O₃) स्तर',
      adviceEn:
        'Shift walks earlier or stay indoors — ozone irritates lungs and can cause coughing or chest tightness.',
      adviceHi:
        'बाहरी सैर टालें — ओज़ोन फेफड़ों में जलन, खाँसी और सीने में जकड़न पैदा कर सकती है।',
    })
  }
  if (so2 !== undefined && so2 >= 80) {
    alerts.push({
      id: 'pol-so2',
      pollutant: 'SO₂',
      value: so2,
      severity: 'urgent',
      titleEn: 'Elevated SO₂ gas',
      titleHi: 'बढ़ी हुई SO₂ गैस',
      adviceEn:
        'Keep sensitive respiratory patients indoors; watch closely for wheezing or shortness of breath.',
      adviceHi:
        'श्वसन रोगियों को अंदर रखें और घरघराहट या साँस फूलने पर तुरंत ध्यान दें।',
    })
  }
  if (co !== undefined && co >= 100) {
    alerts.push({
      id: 'pol-co',
      pollutant: 'CO',
      value: co,
      severity: 'caution',
      titleEn: 'Elevated Carbon Monoxide (CO)',
      titleHi: 'बढ़ा हुआ कार्बन मोनोऑक्साइड (CO)',
      adviceEn:
        'Heart & elderly patients should avoid exertion outdoors and never use unvented heaters/sigri in closed rooms.',
      adviceHi:
        'हृदय रोगी व बुज़ुर्ग बाहर भारी श्रम न करें और बंद कमरे में हीटर/सिगड़ी बिल्कुल न चलाएँ।',
    })
  }
  return alerts
}

export interface WeatherRiskAssessment {
  coldFlag: boolean
  severeColdFlag: boolean
  fogFlag: boolean
  poorAqiFlag: boolean
  severeAqiFlag: boolean
  severity: 'normal' | 'caution' | 'critical'
  headlineEn: string
  headlineHi: string
}

export function evaluateWeatherRisks(
  weather: LiveWeatherSnapshot | null,
  fallbackAqi: number
): WeatherRiskAssessment {
  const effectiveAqi = weather?.usAqi ?? fallbackAqi
  const temp = weather?.temperatureC
  const feels = weather?.apparentTemperatureC
  const code = weather?.weatherCode ?? 0

  const severeColdFlag =
    temp !== undefined && (temp <= 8 || (feels !== undefined && feels <= 6))
  const coldFlag =
    severeColdFlag || (temp !== undefined && (temp <= 15 || (feels !== undefined && feels <= 13)))
  const fogFlag = code === 45 || code === 48 || ((weather?.humidityPct ?? 0) >= 85 && coldFlag)
  const severeAqiFlag = effectiveAqi >= 300
  const poorAqiFlag = effectiveAqi >= 150

  if (severeColdFlag || severeAqiFlag) {
    return {
      coldFlag,
      severeColdFlag,
      fogFlag,
      poorAqiFlag,
      severeAqiFlag,
      severity: 'critical',
      headlineEn: severeColdFlag
        ? `Severe cold alert (${temp}°C) — strict care needed for elders, respiratory patients & pets`
        : `Severe pollution alert (AQI ${effectiveAqi}${weather?.dominantPollutant ? `, main: ${weather.dominantPollutant}` : ''}) — stay indoors`,
      headlineHi: severeColdFlag
        ? `कड़ाके की ठंड अलर्ट (${temp}°C) — बुज़ुर्गों, श्वसन रोगियों और पालतू जानवरों की सख्त देखभाल करें`
        : `गंभीर प्रदूषण अलर्ट (AQI ${effectiveAqi}${weather?.dominantPollutant ? `, मुख्य: ${weather.dominantPollutant}` : ''}) — घर के अंदर रहें`,
    }
  }

  if (coldFlag || poorAqiFlag || fogFlag) {
    return {
      coldFlag,
      severeColdFlag,
      fogFlag,
      poorAqiFlag,
      severeAqiFlag,
      severity: 'caution',
      headlineEn:
        poorAqiFlag && !coldFlag
          ? `Poor air quality (AQI ${effectiveAqi}) — wear N95 mask & limit outdoor time for elders/sick`
          : coldFlag
          ? `Cold weather caution (${temp}°C) — layer warmly & protect airways`
          : `Smog/fog caution (AQI ${effectiveAqi}) — limit early morning outdoor exposure`,
      headlineHi:
        poorAqiFlag && !coldFlag
          ? `खराब वायु गुणवत्ता (AQI ${effectiveAqi}) — बुज़ुर्ग/रोगियों को N95 मास्क व घर के अंदर रखें`
          : coldFlag
          ? `ठंड सावधानी (${temp}°C) — गर्म परतें पहनें और श्वसन मार्ग बचाएँ`
          : `कोहरा/स्मॉग सावधानी (AQI ${effectiveAqi}) — सुबह बाहर निकलने से बचें`,
    }
  }

  return {
    coldFlag: false,
    severeColdFlag: false,
    fogFlag: false,
    poorAqiFlag: false,
    severeAqiFlag: false,
    severity: 'normal',
    headlineEn: 'Conditions are comfortable for normal daily activity.',
    headlineHi: 'मौसम व हवा सामान्य दैनिक गतिविधियों के लिए अनुकूल हैं।',
  }
}

/**
 * Generates clean, direct public pharmacy search URLs (no scraping or automation).
 */
export function buildMedicineBuyLinks(query: string) {
  const q = encodeURIComponent(query.trim())
  const slug = encodeURIComponent(query.trim().toLowerCase().replace(/\s+/g, '-'))
  return {
    amazon: `https://www.amazon.in/s?k=${q}`,
    oneMg: `https://www.1mg.com/search/all?name=${q}`,
    apollo: `https://www.apollopharmacy.in/search-medicines/${slug}`,
    pharmeasy: `https://pharmeasy.in/search/all?name=${q}`,
  }
}
