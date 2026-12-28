
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type FormEvent,
} from "react";

type WeatherData = {
  name: string;
  country?: string;
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  daily: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
  };
};

type GeocodingResponse = {
  results?: {
    name: string;
    country?: string;
    latitude: number;
    longitude: number;
  }[];
};

type WeatherApiResponse = {
  current: WeatherData["current"];
  daily: WeatherData["daily"];
};

function getWeatherDescription(code: number): string {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Fog";
  if ([51, 53, 55].includes(code)) return "Drizzle";
  if ([56, 57].includes(code)) return "Freezing drizzle";
  if ([61, 63, 65].includes(code)) return "Rain";
  if ([66, 67].includes(code)) return "Freezing rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([85, 86].includes(code)) return "Snow showers";
  if (code === 95) return "Thunderstorm";
  if ([96, 99].includes(code)) return "Thunderstorm with hail";

  return "Unknown weather";
}

function getWeatherIcon(code: number): string {
  if (code === 0) return "☀️";
  if ([1, 2].includes(code)) return "🌤️";
  if (code === 3) return "☁️";
  if ([45, 48].includes(code)) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return "🌦️";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄️";
  if ([95, 96, 99].includes(code)) return "⛈️";

  return "🌤️";
}

function WeatherApp() {
  const [city, setCity] = useState("Tehran");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const requestId = useRef(0);

  const getWeather = useCallback(
    async (cityName: string, signal?: AbortSignal) => {
      const currentRequestId = ++requestId.current;

      try {
        setLoading(true);
        setError("");

        const geoResponse = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            cityName.trim()
          )}&count=1&language=en&format=json`,
          { signal }
        );

        if (!geoResponse.ok) {
          throw new Error("Unable to search for city.");
        }

        const geoData: GeocodingResponse = await geoResponse.json();

        const location = geoData.results?.[0];

        if (!location) {
          throw new Error("City not found.");
        }

        const weatherResponse = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`,
          { signal }
        );

        if (!weatherResponse.ok) {
          throw new Error("Unable to get weather information.");
        }

        const weatherData: WeatherApiResponse =
          await weatherResponse.json();

        if (currentRequestId !== requestId.current) return;

        setWeather({
          ...weatherData,
          name: location.name,
          country: location.country,
        });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        if (currentRequestId !== requestId.current) return;

        console.error("Weather API Error:", error);

        setError(
          error instanceof Error
            ? error.message
            : "Something went wrong."
        );

        setWeather(null);
      } finally {
        if (currentRequestId === requestId.current) {
          setLoading(false);
        }
      }
    },
    []
  );

 useEffect(() => {
  const controller = new AbortController();

  async function loadInitialWeather() {
    await getWeather("Tehran", controller.signal);
  }

  loadInitialWeather();

  return () => {
    controller.abort();
  };
}, [getWeather]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!city.trim() || loading) return;

    getWeather(city);
  }

  return (
    <div className="min-h-screen bg-linear-to-br from-sky-400 via-blue-500 to-indigo-700 px-4 py-8 text-white">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Skycast ⛅</h1>
          </div>

          <div className="text-5xl">
            {weather
              ? getWeatherIcon(weather.current.weather_code)
              : "⛅"}
          </div>
        </header>

        <form onSubmit={handleSubmit} className="mb-8 flex gap-3">
          <input
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="Search for a city..."
            aria-label="City name"
            className="flex-1 rounded-full border border-white/30 bg-white/20 px-5 py-4 outline-none backdrop-blur-xl duration-300 focus:ring-2 focus:ring-white"
            type="text"
          />

          <button
            type="submit"
            disabled={loading || !city.trim()}
            className="rounded-full bg-white px-6 font-bold text-blue-600 transition hover:scale-105 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Search"}
          </button>
        </form>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/30 border-t-white" />

            <p className="mt-5 text-lg">Loading weather...</p>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="rounded-3xl border border-red-300/30 bg-red-500/20 p-8 text-center backdrop-blur-xl"
          >
            <div className="mb-2 text-white/80">❌</div>

            <h2 className="text-2xl font-semibold">
              Something went wrong
            </h2>

            <p className="mt-2 text-white/80">{error}</p>

            <button
              onClick={() => getWeather(city)}
              className="mt-6 rounded-xl bg-white px-6 py-3 font-semibold text-red-600"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && weather && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-white/20 bg-white/15 p-6 shadow-2xl backdrop-blur-2xl sm:p-10">
              <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
                <div>
                  <p className="text-white/60">Current weather</p>

                  <h2 className="mt-2 text-5xl font-bold">
                    {weather.name}
                  </h2>

                  <p className="mt-1 text-white/70">
                    {weather.country}
                  </p>

                  <p className="mt-4 text-white/70">
                    {getWeatherDescription(
                      weather.current.weather_code
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-7xl">
                    {getWeatherIcon(weather.current.weather_code)}
                  </div>

                  <p className="text-7xl font-bold">
                    {Math.round(weather.current.temperature_2m)}°
                  </p>
                </div>
              </div>

              <div className="mt-8 flex gap-6 text-lg">
                <span>
                  ⬆️{" "}
                  {Math.round(
                    weather.daily.temperature_2m_max[0] ?? 0
                  )}°
                </span>

                <span>
                  ⬇️{" "}
                  {Math.round(
                    weather.daily.temperature_2m_min[0] ?? 0
                  )}°
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-3xl border border-white/20 bg-white/15 p-6 backdrop-blur-xl">
                <p className="text-white/60">Humidity</p>

                <p className="mt-2 text-3xl font-bold">
                  {weather.current.relative_humidity_2m}%
                </p>

                <p className="mt-2">💧 Moisture</p>
              </div>

              <div className="rounded-3xl border border-white/20 bg-white/15 p-6 backdrop-blur-2xl">
                <p className="text-white/60">Wind</p>

                <p className="mt-2 text-3xl font-bold">
                  {weather.current.wind_speed_10m.toFixed(1)}
                </p>

                <p className="mt-2">💨 km/h</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default WeatherApp;
