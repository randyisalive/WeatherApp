import type { WeatherCategory } from "../types/weather";

interface WeatherIconProps {
  category: WeatherCategory;
  isDay?: boolean;
  size?: number;
  label?: string;
}

export function WeatherIcon({ category, isDay = true, size = 32, label }: WeatherIconProps) {
  const title = label ?? category.replace("-", " ");

  const renderBody = () => {
    switch (category) {
      case "clear":
        if (isDay) {
          return (
            <g className="wi-pulse">
              <circle cx="32" cy="32" r="11" fill="#fbbf24" />
              <g stroke="#fde047" strokeWidth="3" strokeLinecap="round">
                <line x1="32" y1="9" x2="32" y2="15" />
                <line x1="32" y1="49" x2="32" y2="55" />
                <line x1="9" y1="32" x2="15" y2="32" />
                <line x1="49" y1="32" x2="55" y2="32" />
                <line x1="15.7" y1="15.7" x2="20" y2="20" />
                <line x1="44" y1="44" x2="48.3" y2="48.3" />
                <line x1="48.3" y1="15.7" x2="44" y2="20" />
                <line x1="20" y1="44" x2="15.7" y2="48.3" />
              </g>
            </g>
          );
        }
        return (
          <g className="wi-pulse">
            <path
              d="M38 14a18 18 0 1 0 12 31.5A14.5 14.5 0 0 1 38 14Z"
              fill="#e2e8f0"
            />
            <circle cx="48" cy="18" r="1.8" fill="#fef08a" />
            <circle cx="54" cy="28" r="1.2" fill="#e2e8f0" />
          </g>
        );

      case "partly-cloudy":
        return (
          <g>
            {isDay ? (
              <circle cx="24" cy="23" r="9.5" fill="#fbbf24" className="wi-pulse" />
            ) : (
              <path
                d="M27 12a10 10 0 1 0 8 16.5A8.2 8.2 0 0 1 27 12Z"
                fill="#cbd5e1"
              />
            )}
            <path
              className="wi-float"
              d="M22 46h24a9 9 0 0 0 1.4-17.9A11.5 11.5 0 0 0 25 26.5a8.5 8.5 0 0 0-3 16.5Z"
              fill="#f1f5f9"
            />
          </g>
        );

      case "cloudy":
        return (
          <g className="wi-float">
            <path
              d="M19 36h25a8 8 0 0 0 .8-16 10 10 0 0 0-19.3-1.4A7.5 7.5 0 0 0 19 36Z"
              fill="#cbd5e1"
            />
            <path
              d="M18 46h28a8.5 8.5 0 0 0 1.2-16.9A11 11 0 0 0 25.5 27a8 8 0 0 0-7.5 19Z"
              fill="#e2e8f0"
            />
          </g>
        );

      case "fog":
        return (
          <g>
            <path
              d="M19 34h26a8 8 0 0 0 .9-15.9A10 10 0 0 0 26.5 17 7.5 7.5 0 0 0 19 34Z"
              fill="#cbd5e1"
            />
            <g stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round">
              <line x1="14" y1="41" x2="50" y2="41" />
              <line x1="19" y1="48" x2="45" y2="48" opacity="0.7" />
            </g>
          </g>
        );

      case "drizzle":
      case "rain":
        return (
          <g>
            <path
              className="wi-float"
              d="M19 37h26a8.5 8.5 0 0 0 1.1-16.9A10.8 10.8 0 0 0 25.2 18.4 8 8 0 0 0 19 37Z"
              fill="#e2e8f0"
            />
            <g stroke="#38bdf8" strokeWidth="3" strokeLinecap="round">
              <line x1="23" y1="43" x2="20" y2="51" className="wi-rain" />
              <line x1="33" y1="43" x2="30" y2="52" className="wi-rain wi-rain--delay" />
              {category === "rain" && (
                <line x1="43" y1="43" x2="40" y2="51" className="wi-rain" />
              )}
            </g>
          </g>
        );

      case "freezing-rain":
        return (
          <g>
            <path
              d="M19 36h26a8.5 8.5 0 0 0 1.1-16.9A10.8 10.8 0 0 0 25.2 17.4 8 8 0 0 0 19 36Z"
              fill="#cbd5e1"
            />
            <line
              x1="24"
              y1="42"
              x2="21"
              y2="50"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="34" cy="46" r="2.6" fill="#e0f2fe" />
            <circle cx="43" cy="48" r="2.2" fill="#e0f2fe" />
          </g>
        );

      case "snow":
        return (
          <g>
            <path
              className="wi-float"
              d="M19 36h26a8.5 8.5 0 0 0 1.1-16.9A10.8 10.8 0 0 0 25.2 17.4 8 8 0 0 0 19 36Z"
              fill="#e2e8f0"
            />
            <g fill="#f8fafc">
              <circle cx="23" cy="45" r="2.6" className="wi-rain" />
              <circle cx="32" cy="50" r="2.6" className="wi-rain wi-rain--delay" />
              <circle cx="42" cy="45" r="2.6" className="wi-rain" />
            </g>
          </g>
        );

      case "thunderstorm":
        return (
          <g>
            <path
              className="wi-float"
              d="M19 36h26a8.5 8.5 0 0 0 1.1-16.9A10.8 10.8 0 0 0 25.2 17.4 8 8 0 0 0 19 36Z"
              fill="#cbd5e1"
            />
            <polygon
              points="34,34 26,46 32,46 29,56 41,42 35,42"
              fill="#fbbf24"
              className="wi-pulse"
            />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={title}
      style={{ flexShrink: 0 }}
    >
      {renderBody()}
    </svg>
  );
}
