document.addEventListener("DOMContentLoaded", () => {
  const currentYear = new Date().getFullYear();
  const copyright = document.getElementById("copyright");
  if (copyright) {
    copyright.textContent = `© ${currentYear} Conner Jamison. All Rights Reserved.`;
  }

  const sections = document.querySelectorAll(".panel[id]");
  const navLinks = document.querySelectorAll(".nav-link");

  let activeSection;
  const setActiveLink = () => {
    let current = sections[0] ? sections[0].id : "projects";
    const atBottom = window.scrollY > 0 &&
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
    sections.forEach((section) => {
      const sectionTop = section.getBoundingClientRect().top;
      if (sectionTop <= 180 || atBottom) {
        current = section.id;
      }
    });

    if (activeSection === current) return;
    activeSection = current;
    navLinks.forEach((link) => {
      const active = link.hash === `#${current}`;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  const shell = document.querySelector(".portfolio-shell");
  const profile = document.querySelector(".profile-column");
  const updateLayout = () => {
    setActiveLink();
    // Keep the bottom edge in place while the header scrolls out of view.
    const top = Math.max(0, shell.getBoundingClientRect().top);
    profile.style.setProperty("--shell-top", `${top}px`);
  };

  updateLayout();
  window.addEventListener("scroll", updateLayout);
  window.addEventListener("resize", updateLayout);
  const layoutObserver = new ResizeObserver(updateLayout);
  layoutObserver.observe(document.body);
  layoutObserver.observe(document.querySelector(".top-nav"));

  const projectSwitchButtons = document.querySelectorAll(".project-switch-btn");
  const projectViews = document.querySelectorAll(".project-view");

  if (projectSwitchButtons.length && projectViews.length) {
    const setProjectView = (viewKey) => {
      projectSwitchButtons.forEach((button) => {
        const isActive = button.dataset.projectView === viewKey;
        button.classList.toggle("active", isActive);
        button.setAttribute("aria-selected", String(isActive));
        button.tabIndex = isActive ? 0 : -1;
      });

      projectViews.forEach((view) => {
        const isActive = view.dataset.projectViewContent === viewKey;
        view.classList.toggle("active", isActive);
        view.setAttribute("aria-hidden", String(!isActive));
      });
    };

    projectSwitchButtons.forEach((button) => {
      button.addEventListener("click", () => {
        setProjectView(button.dataset.projectView);
      });

      button.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;

        event.preventDefault();
        const buttons = Array.from(projectSwitchButtons);
        const currentIndex = buttons.indexOf(button);
        let nextIndex = currentIndex;

        if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
        if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % buttons.length;
        if (event.key === "Home") nextIndex = 0;
        if (event.key === "End") nextIndex = buttons.length - 1;

        const nextButton = buttons[nextIndex];
        nextButton.focus();
        setProjectView(nextButton.dataset.projectView);
      });
    });
  }

  const githubCalendarRoot = document.querySelector(".calendar");
  if (githubCalendarRoot) initializeCustomGitHubWidget(githubCalendarRoot, "Connerj1234");
});

async function initializeCustomGitHubWidget(root, username) {
  try {
    const endpoint = `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`;
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Calendar unavailable");

    const { contributions } = await response.json();
    const days = contributions.filter(({ date, count, level }) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isSafeInteger(count) && count >= 0 &&
      Number.isInteger(level) && level >= 0 && level <= 4
    ).sort((a, b) => a.date.localeCompare(b.date));
    if (!days.length) throw new Error("No calendar data");
    renderCustomGitHubGrid(root, username, days);
  } catch {
    root.textContent = "Activity unavailable. View my profile on GitHub below.";
  }
}

function renderCustomGitHubGrid(root, username, contributions) {
  const monthShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const lastDate = new Date(`${contributions[contributions.length - 1].date}T00:00:00Z`);
  const rangeStart = new Date(lastDate);
  rangeStart.setUTCMonth(rangeStart.getUTCMonth() - 4);
  rangeStart.setUTCDate(rangeStart.getUTCDate() + 1);

  const alignedStart = new Date(rangeStart);
  const mondayOffset = (alignedStart.getUTCDay() + 6) % 7;
  alignedStart.setUTCDate(alignedStart.getUTCDate() - mondayOffset);

  const alignedEnd = new Date(lastDate);
  const endOffset = (alignedEnd.getUTCDay() + 6) % 7;
  alignedEnd.setUTCDate(alignedEnd.getUTCDate() + (6 - endOffset));

  const contributionMap = new Map(contributions.map((entry) => [entry.date, entry]));
  const weeks = [];
  let cursor = new Date(alignedStart);
  while (cursor <= alignedEnd) {
    const week = [];
    for (let i = 0; i < 7; i += 1) {
      const dateKey = cursor.toISOString().slice(0, 10);
      const item = contributionMap.get(dateKey) || { date: dateKey, level: 0, count: 0 };
      week.push(item);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }

  let total = 0;
  contributions.forEach((entry) => {
    const entryDate = new Date(`${entry.date}T00:00:00Z`);
    if (entryDate >= rangeStart && entryDate <= lastDate) {
      total += entry.count;
    }
  });

  const monthMarkers = [];
  let previousMonthKey = "";
  weeks.forEach((week, index) => {
    const weekStart = new Date(`${week[0].date}T00:00:00Z`);
    const monthKey = `${weekStart.getUTCFullYear()}-${weekStart.getUTCMonth()}`;
    if (monthKey !== previousMonthKey) {
      monthMarkers.push({ index, label: monthShort[weekStart.getUTCMonth()] });
      previousMonthKey = monthKey;
    }
  });

  root.replaceChildren();

  const link = document.createElement("a");
  link.className = "gh-activity-link";
  link.href = `https://github.com/${username}`;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  const shell = document.createElement("div");
  shell.className = "gh-grid-shell";
  link.appendChild(shell);

  const months = document.createElement("div");
  months.className = "gh-months";
  monthMarkers.forEach((marker) => {
    const label = document.createElement("span");
    label.className = "gh-month-label";
    const denominator = weeks.length;
    label.style.left = `${(marker.index / denominator) * 100}%`;
    if (marker.index === weeks.length - 1) label.style.left = "calc(100% - 2em)";
    label.textContent = marker.label;
    months.appendChild(label);
  });
  shell.appendChild(months);

  const weeksWrap = document.createElement("div");
  weeksWrap.className = "gh-weeks";
  weeks.forEach((week) => {
    const weekColumn = document.createElement("div");
    weekColumn.className = "gh-week";

    week.forEach((day) => {
      const cell = document.createElement("div");
      cell.className = `gh-day level-${day.level}`;
      cell.title = `${day.date}: ${day.count} contributions`;
      weekColumn.appendChild(cell);
    });

    weeksWrap.appendChild(weekColumn);
  });
  shell.appendChild(weeksWrap);
  root.appendChild(link);

  const summary = document.createElement("p");
  summary.className = "gh-summary";
  summary.textContent = `${total} contributions in the last 4 months`;
  root.appendChild(summary);
}

const contactForm = document.getElementById("contact-form");
const contactMessage = document.getElementById("contact-message");
const EMAILJS_SERVICE_ID = "service_3145k1q";
const EMAILJS_TEMPLATE_ID = "template_07pmf12";
const EMAILJS_PUBLIC_KEY = "Cwh2IHGKHlUtxZeSW";

if (contactForm && contactMessage) {
  const submit = contactForm.querySelector('button[type="submit"]');
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;

    const name = contactForm.user_name.value.trim();
    const email = contactForm.user_email.value.trim();
    const message = contactForm.user_message.value.trim();
    if (!name || !email || !message) {
      contactMessage.dataset.state = "error";
      contactMessage.textContent = "Please enter your name, email and message.";
      return;
    }

    submit.disabled = true;
    contactMessage.dataset.state = "sending";
    contactMessage.textContent = "Sending message…";
    try {
      const response = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          service_id: EMAILJS_SERVICE_ID,
          template_id: EMAILJS_TEMPLATE_ID,
          user_id: EMAILJS_PUBLIC_KEY,
          template_params: {
            user_name: name, user_email: email, user_message: message,
            from_name: name, from_email: email, message, reply_to: email,
          },
        }),
      });
      if (!response.ok) throw new Error("Email service unavailable");
      contactMessage.dataset.state = "success";
      contactMessage.textContent = "Message sent successfully!";
      contactForm.reset();
    } catch {
      contactMessage.dataset.state = "error";
      contactMessage.textContent = "Couldn’t confirm delivery. Please try again later.";
    } finally {
      submit.disabled = false;
    }
  });
}
