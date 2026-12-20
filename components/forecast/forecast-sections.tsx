import clsx from "clsx";
import { forecastLinks } from "@/data/forecast";
import { portfolio } from "@/data/portfolio";
import styles from "./forecast.module.css";

// Everything about the person now opens from the tiles on the chart; all that
// is left below it is how to get in touch.
export function ForecastSections() {
  return (
    <div className={clsx(styles.prose, "bg-[#0a0a0a] text-[#f2f2f2]")}>
      <section id="contact" className="border-t border-white/15 px-[5.55%] pb-28 pt-6">
        <div className={clsx(styles.mono, "text-[11px] tracking-[0.08em] text-[#b8b8b8]")}>STILL A DISTRIBUTION</div>
        <div className="mt-14">
          <p className="max-w-[24ch] text-[clamp(2rem,3.75vw,3.375rem)] leading-[1.04] tracking-[-0.035em]">
          The rest hasn&rsquo;t been drawn yet.
        </p>
          <p className="mt-5 max-w-[48ch] text-base leading-[1.55] text-[#b8b8b8]">{portfolio.contactLine}</p>
          <div className="mt-9 flex flex-wrap items-center gap-2">
          <a
            href={`mailto:${portfolio.email}`}
            className="flex min-h-11 items-center rounded-[3px] border border-[#f2f2f2] bg-[#f2f2f2] px-5 text-sm font-medium text-[#0a0a0a] transition-colors hover:bg-white"
          >
            {portfolio.email}
          </a>
          <a
            href={portfolio.cv}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center rounded-[3px] border border-white/40 px-5 text-sm transition-colors hover:border-white"
          >
            CV (PDF) ↗
          </a>
          {forecastLinks
            .filter((link) => link.href.startsWith("http"))
            .map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center rounded-[3px] border border-white/40 px-5 text-sm transition-colors hover:border-white"
              >
                {link.label}
              </a>
            ))}
        </div>
        </div>
      </section>
    </div>
  );
}
