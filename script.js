/* =========================================
   VYAPARSETU V2 — MAIN JAVASCRIPT
========================================= */

const SUPABASE_URL = "https://wrjrfpncrpcbibolbwko.supabase.co";

const SUPABASE_KEY = "sb_publishable_wRDl-kY6ubMuGRBZn_yAKg_6Xyxgl9v";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

let allBusinesses = [];
let currentBusinesses = [];
let activeCategory = "";
let currentSearch = "";


/* =========================================
   INITIALISE WEBSITE
========================================= */

document.addEventListener("DOMContentLoaded", async () => {

    setCurrentYear();

    setupMobileMenu();

    setupSearch();

    setupFilters();

    setupCategoryButtons();

    setupModal();

    await loadBusinesses();

});


/* =========================================
   CURRENT YEAR
========================================= */

function setCurrentYear() {

    const year = document.getElementById("currentYear");

    if (year) {
        year.textContent = new Date().getFullYear();
    }

}


/* =========================================
   MOBILE NAVIGATION
========================================= */

function setupMobileMenu() {

    const toggle = document.getElementById("menuToggle");

    const navigation = document.getElementById("mainNav");

    if (!toggle || !navigation) return;

    toggle.addEventListener("click", () => {

        navigation.classList.toggle("active");

    });

    navigation.querySelectorAll("a").forEach(link => {

        link.addEventListener("click", () => {

            navigation.classList.remove("active");

        });

    });

}


/* =========================================
   LOAD BUSINESSES
========================================= */

async function loadBusinesses() {

    const results = document.getElementById("businessResults");

    if (results) {
        results.innerHTML = '<div class="loading-state">Loading local businesses...</div>';
    }

    try {

        const { data, error } = await supabaseClient
            .from("businesses")
            .select("*")
            .eq("approval_status", "approved")
            .eq("is_published", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        allBusinesses = data || [];

        await loadBusinessPhotos();

        applyFilters();

    } catch (error) {

        console.error("Business loading error:", error);

        if (results) {
            results.innerHTML = `
                <div class="loading-state">
                    Unable to load businesses right now.
                    Please try again later.
                </div>
            `;
        }

    }

}


/* =========================================
   LOAD BUSINESS PHOTOS
========================================= */

async function loadBusinessPhotos() {

    if (!allBusinesses.length) return;

    const businessIds = allBusinesses.map(
        business => business.id
    );

    const { data, error } = await supabaseClient
        .from("business_photos")
        .select("id,business_id,image_url,caption,is_cover,display_order")
        .in("business_id", businessIds)
        .order("display_order", { ascending: true });

    if (error) {

        console.warn("Business gallery loading:", error);

        return;

    }

    const photos = data || [];

    allBusinesses = allBusinesses.map(business => {

        const businessPhotos = photos.filter(
            photo => photo.business_id === business.id
        );

        const coverPhoto = businessPhotos.find(
            photo => photo.is_cover
        );

        return {
            ...business,
            photos: businessPhotos,
            displayImage:
                coverPhoto?.image_url ||
                business.image_url ||
                businessPhotos[0]?.image_url ||
                ""
        };

    });

}


/* =========================================
   SEARCH
========================================= */

function setupSearch() {

    const input = document.getElementById("businessSearch");

    const button = document.getElementById("searchButton");

    if (!input) return;

    const performSearch = () => {

        currentSearch = input.value.trim();

        applyFilters();

        document.getElementById("explore")?.scrollIntoView({
            behavior: "smooth"
        });

    };

    button?.addEventListener("click", performSearch);

    input.addEventListener("keydown", event => {

        if (event.key === "Enter") {
            performSearch();
        }

    });

    document.querySelectorAll(".search-tag").forEach(tag => {

        tag.addEventListener("click", () => {

            input.value = tag.dataset.search || "";

            performSearch();

        });

    });

}


/* =========================================
   FILTERS
========================================= */

function setupFilters() {

    const categoryFilter = document.getElementById("categoryFilter");

    const locationFilter = document.getElementById("locationFilter");

    categoryFilter?.addEventListener("change", () => {

        activeCategory = categoryFilter.value;

        applyFilters();

    });

    locationFilter?.addEventListener("input", applyFilters);

    document.getElementById("clearFilters")?.addEventListener(
        "click",
        clearFilters
    );

}


/* =========================================
   CATEGORY BUTTONS
========================================= */

function setupCategoryButtons() {

    document.querySelectorAll(".category-card").forEach(card => {

        card.addEventListener("click", () => {

            activeCategory = card.dataset.category || "";

            const filter = document.getElementById("categoryFilter");

            if (filter) {
                filter.value = activeCategory;
            }

            document.querySelectorAll(".category-card").forEach(item => {
                item.classList.remove("active");
            });

            card.classList.add("active");

            applyFilters();

            document.getElementById("explore")?.scrollIntoView({
                behavior: "smooth"
            });

        });

    });

}


/* =========================================
   FILTER AND SEARCH ENGINE
========================================= */

async function applyFilters() {

    const locationInput = document.getElementById("locationFilter");

    const locality = locationInput?.value.trim().toLowerCase() || "";

    let results = [...allBusinesses];

    // Category filtering

    if (activeCategory) {

        results = results.filter(business => {

            const category = normalise(business.category);

            return category.includes(
                normalise(activeCategory)
            );

        });

    }

    // Locality filtering

    if (locality) {

        results = results.filter(business => {

            const address = normalise(business.address);

            return address.includes(normalise(locality));

        });

    }

    // Database search

    if (currentSearch) {

        try {

            const { data, error } = await supabaseClient.rpc(
                "search_vyaparsetu_businesses",
                {
                    search_query: currentSearch,
                    category_filter: activeCategory || null,
                    result_limit: 100
                }
            );

            if (error) throw error;

            const searchIds = new Set(
                (data || []).map(item => String(item.id))
            );

            results = results.filter(
                business => searchIds.has(String(business.id))
            );

        } catch (error) {

            console.error("Database search error:", error);

            // Basic local fallback if RPC is unavailable

            const term = normalise(currentSearch);

            results = results.filter(business => {

                const searchable = normalise([
                    business.business_name,
                    business.category,
                    business.description,
                    business.address
                ].join(" "));

                return searchable.includes(term);

            });

        }

    }

    currentBusinesses = results;

    renderBusinesses(results);

}


/* =========================================
   NORMALISE SEARCH TEXT
========================================= */

function normalise(value) {

    return String(value || "")
        .normalize("NFKC")
        .toLocaleLowerCase("hi-IN")
        .trim()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ");

}


/* =========================================
   CLEAR FILTERS
========================================= */

function clearFilters() {

    currentSearch = "";

    activeCategory = "";

    const search = document.getElementById("businessSearch");

    const category = document.getElementById("categoryFilter");

    const location = document.getElementById("locationFilter");

    if (search) search.value = "";

    if (category) category.value = "";

    if (location) location.value = "";

    document.querySelectorAll(".category-card").forEach(card => {
        card.classList.remove("active");
    });

    applyFilters();

}


/* =========================================
   RENDER BUSINESS CARDS
========================================= */

function renderBusinesses(businesses) {

    const container = document.getElementById("businessResults");

    const emptyState = document.getElementById("noBusinesses");

    if (!container) return;

    container.innerHTML = "";

    if (!businesses.length) {

        if (emptyState) emptyState.hidden = false;

        return;

    }

    if (emptyState) emptyState.hidden = true;

    businesses.forEach(business => {

        const card = document.createElement("article");

        card.className = "business-card";

        const image = business.displayImage
            ? safeUrl(business.displayImage)
            : "";

        const phone = cleanPhone(business.phone);

        const imageMarkup = image
            ? `<img class="business-card-image" src="${escapeHTML(image)}" alt="${escapeHTML(business.business_name)}" loading="lazy">`
            : `<div class="business-card-image"></div>`;

        card.innerHTML = `

            ${imageMarkup}

            <div class="business-card-body">

                <span class="business-card-category">
                    ${escapeHTML(business.category || "Local Business")}
                </span>

                <h3>${escapeHTML(business.business_name)}</h3>

                <p>
                    ${escapeHTML(shorten(business.description, 105))}
                </p>

                <div class="business-card-address">
                    📍 ${escapeHTML(business.address || "Address not provided")}
                </div>

                <div class="business-card-actions">

                    <button
                        class="view-business-button"
                        type="button"
                        data-business-id="${business.id}"
                    >
                        View Details
                    </button>

                    ${
                        phone
                        ? `<a
                            class="contact-business-button"
                            href="tel:${escapeHTML(phone)}"
                        >Contact</a>`
                        : ""
                    }

                </div>

            </div>

        `;

        card.querySelector(".view-business-button")
            .addEventListener("click", () => openBusiness(business.id));

        container.appendChild(card);

    });

}


/* =========================================
   BUSINESS DETAIL MODAL
========================================= */

function setupModal() {

    const modal = document.getElementById("businessModal");

    const close = document.getElementById("closeBusinessModal");

    close?.addEventListener("click", () => {

        modal.hidden = true;

    });

    modal?.addEventListener("click", event => {

        if (event.target === modal) {
            modal.hidden = true;
        }

    });

    document.addEventListener("keydown", event => {

        if (event.key === "Escape" && modal) {
            modal.hidden = true;
        }

    });

}


function openBusiness(id) {

    const business = allBusinesses.find(
        item => String(item.id) === String(id)
    );

    if (!business) return;

    const modal = document.getElementById("businessModal");

    const content = document.getElementById("businessModalContent");

    if (!modal || !content) return;

    const image = business.displayImage
        ? safeUrl(business.displayImage)
        : "";

    const phone = cleanPhone(business.phone);

    const whatsapp = cleanPhone(business.whatsapp || business.phone);

    const mapsQuery = encodeURIComponent(
        business.address || business.business_name
    );

    const gallery = (business.photos || [])
        .map(photo => `
            <img
                src="${escapeHTML(safeUrl(photo.image_url))}"
                alt="${escapeHTML(photo.caption || business.business_name)}"
                loading="lazy"
            >
        `).join("");

    content.innerHTML = `

        ${image
            ? `<img src="${escapeHTML(image)}" alt="${escapeHTML(business.business_name)}">`
            : ""
        }

        <span class="business-card-category">
            ${escapeHTML(business.category || "Local Business")}
        </span>

        <h2>${escapeHTML(business.business_name)}</h2>

        <p>${escapeHTML(business.description || "Welcome to our business.")}</p>

        <p>📍 ${escapeHTML(business.address || "Address not provided")}</p>

        ${
            business.opening_hours
            ? `<p>🕒 ${escapeHTML(formatOpeningHours(business.opening_hours))}</p>`
            : ""
        }

        <div class="business-card-actions">

            ${
                phone
                ? `<a class="view-business-button" href="tel:${escapeHTML(phone)}">Call Business</a>`
                : ""
            }

            ${
                whatsapp
                ? `<a class="contact-business-button" href="https://wa.me/${encodeURIComponent(whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`
                : ""
            }

            <a
                class="contact-business-button"
                href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}"
                target="_blank"
                rel="noopener noreferrer"
            >
                Directions
            </a>

        </div>

        ${gallery ? `<h3>Business Gallery</h3><div class="business-gallery">${gallery}</div>` : ""}

        ${
            business.website
            ? `<p><a href="${escapeHTML(safeWebsite(business.website))}" target="_blank" rel="noopener noreferrer">Visit Website</a></p>`
            : ""
        }

    `;

    modal.hidden = false;

}


/* =========================================
   UTILITY FUNCTIONS
========================================= */

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);

}


function safeUrl(value) {

    try {

        const url = new URL(value, window.location.origin);

        if (url.protocol !== "https:" && url.protocol !== "http:") {
            return "";
        }

        return url.href;

    } catch {

        return "";

    }

}


function safeWebsite(value) {

    let website = String(value || "").trim();

    if (!/^https?:\/\//i.test(website)) {
        website = "https://" + website;
    }

    return safeUrl(website);

}


function cleanPhone(value) {

    return String(value || "").replace(/[^\d+]/g, "");

}


function shorten(value, limit) {

    const text = String(value || "Discover this local business.");

    return text.length > limit
        ? text.substring(0, limit).trim() + "..."
        : text;

}


function formatOpeningHours(hours) {

    if (typeof hours === "string") return hours;

    if (typeof hours !== "object" || hours === null) return "";

    return Object.entries(hours)
        .map(([day, time]) => `${day}: ${time}`)
        .join(" | ");

}
