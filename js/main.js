/**
 * Bootstraps race sections from data/races.json and wires scroll-spy nav.
 */
(function main() {
  const racesRoot = document.getElementById("races");
  const navList = document.getElementById("race-nav-list");

  if (!racesRoot || !navList) return;

  fetch("data/races.json")
    .then((res) => {
      if (!res.ok) throw new Error(`Failed to load races.json (${res.status})`);
      return res.json();
    })
    .then((races) => {
      races.forEach((race) => {
        const section = document.createElement("section");
        section.id = race.id;
        section.className = "race-section";
        section.style.contentVisibility = "auto";
        section.style.containIntrinsicSize = "800px";

        const navItem = document.createElement("li");
        const navLink = document.createElement("a");
        navLink.href = `#${race.id}`;
        navLink.textContent = race.navLabel;
        navItem.appendChild(navLink);
        navList.appendChild(navItem);

        if (race.cancelled) {
          section.innerHTML = `
            <h2>${race.title}</h2>
            <p class="cancelled-note">Cancelled / red-flagged due to rain — half points awarded behind the safety car.</p>
            <p class="annotation">${race.annotation}</p>
          `;
          racesRoot.appendChild(section);
          return;
        }

        section.innerHTML = `
          <div class="raceTrace" id="${race.containerId}"></div>
          <p class="annotation">${race.annotation}</p>
        `;
        racesRoot.appendChild(section);

        // Lazy-render when the section approaches the viewport
        const observer = new IntersectionObserver(
          (entries, obs) => {
            entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              createRaceTrace(race);
              obs.unobserve(entry.target);
            });
          },
          { rootMargin: "200px 0px" }
        );
        observer.observe(section);
      });

      initScrollSpy();
    })
    .catch((err) => {
      racesRoot.innerHTML = `<p class="error">Could not load race data: ${err.message}</p>`;
    });

  function initScrollSpy() {
    const links = [...document.querySelectorAll(".section-nav a")];
    const sections = links
      .map((link) => document.querySelector(link.getAttribute("href")))
      .filter(Boolean);

    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          links.forEach((link) => {
            const li = link.parentElement;
            if (link.getAttribute("href") === `#${id}`) {
              li.classList.add("active");
            } else {
              li.classList.remove("active");
            }
          });
        });
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: 0 }
    );

    sections.forEach((section) => spy.observe(section));
  }
})();
