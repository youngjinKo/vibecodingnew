import { Hero } from "@/components/sections/hero";
import { About } from "@/components/sections/about";
import { Skills } from "@/components/sections/skills";
import { Projects } from "@/components/sections/projects";
import { Contact } from "@/components/sections/contact";
import { areas, isTodo, profile } from "@/content/profile";

export default function Home() {
  const sameAs = [profile.githubUrl, ...profile.socialLinks.map((l) => l.url)].filter(
    (u) => !isTodo(u),
  );
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    email: `mailto:${profile.email}`,
    jobTitle: profile.job,
    url: profile.siteUrl,
    knowsAbout: areas.map((a) => `${a.title} (${a.subtitle})`),
    ...(sameAs.length > 0 && { sameAs }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <About />
      <Skills />
      <Projects />
      <Contact />
    </>
  );
}
