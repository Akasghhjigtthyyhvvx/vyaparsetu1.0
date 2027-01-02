// ==========================================
// VYAPARSETU - PUBLIC WEBSITE
// Supabase-connected business listings
// ==========================================

const SUPABASE_URL = "https://wrjrfpncrpcbibolbwko.supabase.co";
const SUPABASE_KEY = "sb_publishable_wRDl-kY6ubMuGRBZn_yAKg_6Xyxgl9v";

// Existing fictional demo listings
const demoBusinesses = [
  {
    id: 1,
    name: "Aarogya Care Pharmacy",
    category: "pharmacy",
    label: "Pharmacy / Dispensary",
    icon: "✚",
    desc: "Sample local pharmacy profile for the V1.0 demo market.",
    area: "Demo Market",
    hours: "9:00 AM – 10:00 PM",
    price: "₹",
    demo: true
  },
  {
    id: 2,
    name: "The Local Plate",
    category: "food",
    label: "Food & Restaurant",
    icon: "🍴",
    desc: "Sample neighbourhood food business profile.",
    area: "Demo Market",
    hours: "11:00 AM – 10:30 PM",
    price: "₹₹",
    demo: true
  },
  {
    id: 3,
    name: "Setu Engineering Works",
    category: "repair",
    label: "Repair & Engineering",
    icon: "⚙",
    desc: "Sample repair and engineering service profile.",
    area: "Demo Market",
    hours: "9:00 AM – 7:00 PM",
    price: "₹₹",
    demo: true
  },
  {
    id: 4,
    name: "Bridgeview Stay",
    category: "hotel",
    label: "Hotel / Accommodation",
    icon: "⌂",
    desc: "Sample accommodation listing for demonstration.",
    area: "Demo Market",
    hours: "Open 24 hours",
    price: "₹₹₹",
    demo: true
  },
  {
    id: 5,
    name: "NextGen Electronics",
    category: "electronics",
    label: "Electronics",
    icon: "▣",
    desc: "Sample electronics store profile.",
    area: "Demo Market",
    hours: "10:00 AM – 9:00 PM",
    price: "₹₹",
    demo: true
  },
  {
    id: 6,
    name: "Fresh Basket Market",
    category: "food",
    label: "Grocery / Daily Needs",
    icon: "▦",
    desc: "Sample local grocery and daily-needs profile.",
    area: "Demo Market",
    hours: "7:00 AM – 10:00 PM",
    price: "₹₹",
    demo: true
  }
];

let realBusinesses = [];
let allBusinesses = [];

const grid = document.getElementById("businessGrid");
const searchInput = document.getElementById("searchInput");
const modalBackdrop = document.getElementById("modalBackdrop");
const modalContent = document.getElementById("modalContent");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// Convert database categories into homepage categories
function getCategory(category) {
  const value = String(category || "").toLowerCase();

  if (value.includes("food")) return "food";
  if (value.includes("grocery")) return "food";
  if (value.includes("retail")) return "food";
  if (value.includes("pharmacy")) return "pharmacy";
  if (value.includes("medical")) return "pharmacy";
  if (value.includes("repair")) return "repair";
  if (value.includes("service")) return "repair";
  if (value.includes("engineering")) return "repair";
  if (value.includes("electronic")) return "electronics";
  if (value.includes("hotel")) return "hotel";

  return "other";
}

function getCategoryLabel(category) {
  const labels = {
    food: "Food & Restaurant",
    pharmacy: "Medical & Pharmacy",
    repair: "Repair & Services",
    electronics: "Electronics",
    hotel: "Hotel / Accommodation",
    other: "Local Business"
  };

  return labels[category] || "Local Business";
}

function getCategoryIcon(category) {
  const icons = {
    food: "🍴",
    pharmacy: "✚",
    repair: "⚙",
    electronics: "▣",
    hotel: "⌂",
    other: "🏪"
  };

  return icons[category] || "🏪";
}

// Convert Supabase records into homepage format
function formatBusiness(row) {
  return {
    id: row.id,
    name: row.business_name,
    category: getCategory(row.category),
    label: row.category || getCategoryLabel(getCategory(row.category)),
    icon: getCategoryIcon(getCategory(row.category)),
    desc: row.description || "Discover this local business on VyaparSetu.",
    area: row.address || "Address not provided",
    hours: "Contact business for opening hours",
    price: "Contact for details",
    phone: row.phone || "",
    whatsapp: row.whatsapp || "",
    email: row.contact_email || "",
    website: row.website || "",
    image: row.image_url || "",
    demo: false
  };
}

// Fetch approved businesses from Supabase
async function loadRealBusinesses() {
  try {
    const { data, error } = await window.vyaparSetuDB
      .from("businesses")
      .select("*")
      .eq("approval_status", "approved")
      .eq("is_published", true)
      .order("created_at", { ascending: false });

    if (error) throw error;

    realBusinesses = (data || []).map(formatBusiness);

    console.log("VyaparSetu businesses loaded:", realBusinesses);

  } catch (error) {
    console.error("Could not load businesses:", error);

    realBusinesses = [];
  }

  allBusinesses = [...realBusinesses, ...demoBusinesses];

  render(allBusinesses);
}

// Render business cards
function render(list) {
  if (!grid) return;

  if (!list.length) {
    grid.innerHTML = `
      <div style="grid-column:1/-1;padding:35px;border:1px dashed #ccd2db;border-radius:18px;text-align:center;color:#718096">
        No businesses found. Try another search.
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map((business, index) => `
    <article class="business-card">

      <div class="biz-top">
        <div class="biz-icon">${escapeHTML(business.icon)}</div>

        <span class="demo-badge">
          ${business.demo ? "DEMO • SAMPLE" : "LISTED BUSINESS"}
        </span>
      </div>

      <h3>${escapeHTML(business.name)}</h3>

      <div class="category">
        ${escapeHTML(business.label)}
      </div>

      <p class="biz-desc">
        ${escapeHTML(business.desc)}
      </p>

      <div class="biz-meta">
        <span class="meta">◉ ${escapeHTML(business.area)}</span>
        <span class="meta">◷ ${escapeHTML(business.hours)}</span>
      </div>

      <div class="biz-actions">

        <button
          type="button"
          class="view-business"
          data-index="${index}">
          View Profile
        </button>

        <a
          class="map-link"
          target="_blank"
          rel="noopener"
          href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(business.name + " " + business.area)}">
          Maps ↗
        </a>

      </div>
    </article>
  `).join("");

  grid.querySelectorAll(".view-business").forEach(button => {
    button.addEventListener("click", () => {
      const business = list[Number(button.dataset.index)];
      openBusiness(business);
    });
  });
}

// Open business details
function openBusiness(business) {
  if (!business) return;

  const contact = business.demo
    ? "<p>Demo contact information</p>"
    : `
      ${business.phone ? `<p><b>Phone:</b> ${escapeHTML(business.phone)}</p>` : ""}
      ${business.whatsapp ? `<p><b>WhatsApp:</b> ${escapeHTML(business.whatsapp)}</p>` : ""}
      ${business.email ? `<p><b>Email:</b> ${escapeHTML(business.email)}</p>` : ""}
      ${business.website ? `<p><b>Website:</b> <a href="${escapeHTML(business.website)}" target="_blank" rel="noopener">Visit Website ↗</a></p>` : ""}
    `;

  const mapURL = "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(business.name + " " + business.area);

  modalContent.innerHTML = `
    <div class="modal-kicker">
      ${business.demo ? "DEMO • SAMPLE BUSINESS" : "VYAPARSETU BUSINESS"}
    </div>

    <h2 class="modal-title" id="modalTitle">
      ${escapeHTML(business.name)}
    </h2>

    <p class="modal-detail">
      ${escapeHTML(business.label)} · ${escapeHTML(business.area)}
    </p>

    <p class="modal-detail">
      ${escapeHTML(business.desc)}
    </p>

    <div class="modal-list">

      <div>
        <b>Address</b><br>
        ${escapeHTML(business.area)}
      </div>

      <div>
        <b>Opening Hours</b><br>
        ${escapeHTML(business.hours)}
      </div>

      <div>
        <b>Business Category</b><br>
        ${escapeHTML(business.label)}
      </div>

      <div>
        <b>Contact Information</b>
        ${contact}
      </div>

    </div>

    <a
      class="modal-map"
      target="_blank"
      rel="noopener"
      href="${mapURL}">
      Open in Google Maps ↗
    </a>
  `;

  modalBackdrop.classList.add("show");
}

// Search functionality
function applySearch() {
  const query = searchInput.value.trim().toLowerCase();

  const activeFilter =
    document.querySelector(".filter.active")?.dataset.filter || "all";

  const result = allBusinesses.filter(business => {

    const matchesFilter =
      activeFilter === "all" ||
      business.category === activeFilter;

    const searchText = `
      ${business.name}
      ${business.label}
      ${business.desc}
      ${business.area}
    `.toLowerCase();

    return matchesFilter &&
      (!query || searchText.includes(query));
  });

  render(result);

  document.getElementById("businesses")
    .scrollIntoView({ behavior: "smooth" });
}

document.getElementById("searchBtn")
  .addEventListener("click", applySearch);

searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") applySearch();
});

// Category filters
document.querySelectorAll(".filter").forEach(button => {

  button.addEventListener("click", () => {

    document.querySelectorAll(".filter")
      .forEach(item => item.classList.remove("active"));

    button.classList.add("active");

    const query = searchInput.value.trim().toLowerCase();

    const result = allBusinesses.filter(business => {

      const matchesFilter =
        button.dataset.filter === "all" ||
        business.category === button.dataset.filter;

      const searchText = `
        ${business.name}
        ${business.label}
        ${business.desc}
        ${business.area}
      `.toLowerCase();

      return matchesFilter &&
        (!query || searchText.includes(query));
    });

    render(result);
  });

});

// Modal controls
document.getElementById("modalClose")
  .addEventListener("click", () => {
    modalBackdrop.classList.remove("show");
  });

modalBackdrop.addEventListener("click", event => {
  if (event.target === modalBackdrop) {
    modalBackdrop.classList.remove("show");
  }
});

// Mobile navigation
document.getElementById("menuBtn")
  .addEventListener("click", () => {
    document.getElementById("mainNav").classList.toggle("open");
  });

document.querySelectorAll("#mainNav a").forEach(link => {
  link.addEventListener("click", () => {
    document.getElementById("mainNav").classList.remove("open");
  });
});

// Location button
document.getElementById("locationBtn")
  .addEventListener("click", () => {

    const status = document.getElementById("locationStatus");

    if (!navigator.geolocation) {
      status.textContent = "Location is not supported by this browser.";
      return;
    }

    status.textContent = "Requesting your location…";

    navigator.geolocation.getCurrentPosition(
      () => {
        status.textContent =
          "Location detected. Nearby discovery will expand in a future release.";
      },
      () => {
        status.textContent =
          "Location permission was not granted. Demo market remains available.";
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });

// Load Supabase library, then initialize the public website
function initializeVyaparSetu() {

  window.vyaparSetuDB = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  loadRealBusinesses();
}

function loadSupabaseLibrary() {

  if (window.supabase) {
    initializeVyaparSetu();
    return;
  }

  const script = document.createElement("script");

  script.src =
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

  script.onload = initializeVyaparSetu;

  script.onerror = () => {
    console.error("Supabase library could not be loaded.");
    allBusinesses = [...demoBusinesses];
    render(allBusinesses);
  };

  document.head.appendChild(script);
}

// Start website
loadSupabaseLibrary();
