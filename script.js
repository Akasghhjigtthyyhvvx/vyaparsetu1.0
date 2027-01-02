/* =====================================================
   VYAPARSETU V2 — COMPLETE CUSTOMER + MARKETPLACE SYSTEM
===================================================== */

const SUPABASE_URL = "https://wrjrfpncrpcbibolbwko.supabase.co";
const SUPABASE_KEY = "sb_publishable_wRDl-kY6ubMuGRBZn_yAKg_6Xyxgl9v";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

/* =====================================================
   GLOBAL STATE
===================================================== */

let allBusinesses = [];
let currentBusinesses = [];
let activeCategory = "";
let currentSearch = "";

let customerSession = null;
let customerUser = null;
let isCustomerSignup = false;

let cart = [];
let cartBusinessId = null;

let currentReviewBusinessId = null;
let customerLocation = null;


/* =====================================================
   INITIALISE
===================================================== */

document.addEventListener("DOMContentLoaded", async () => {

    setCurrentYear();

    setupMobileMenu();
    setupSearch();
    setupFilters();
    setupCategoryButtons();
    setupModal();

    setupCustomerAccount();
    setupCart();
    setupCheckout();
    setupCustomerProfile();
    setupNearMe();

    await restoreCustomerSession();
    await loadBusinesses();

});


/* =====================================================
   CURRENT YEAR
===================================================== */

function setCurrentYear() {
    const year = document.getElementById("currentYear");

    if (year) {
        year.textContent = new Date().getFullYear();
    }
}


/* =====================================================
   MOBILE NAVIGATION
===================================================== */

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


/* =====================================================
   LOAD BUSINESSES
===================================================== */

async function loadBusinesses() {

    const results = document.getElementById("businessResults");

    if (results) {
        results.innerHTML =
            '<div class="loading-state">Loading local businesses...</div>';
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


/* =====================================================
   LOAD BUSINESS PHOTOS
===================================================== */

async function loadBusinessPhotos() {

    if (!allBusinesses.length) return;

    const businessIds = allBusinesses.map(business => business.id);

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
            photo => String(photo.business_id) === String(business.id)
        );

        const coverPhoto = businessPhotos.find(photo => photo.is_cover);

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


/* =====================================================
   SEARCH
===================================================== */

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
        if (event.key === "Enter") performSearch();
    });

    document.querySelectorAll(".search-tag").forEach(tag => {

        tag.addEventListener("click", () => {

            input.value = tag.dataset.search || "";

            performSearch();

        });

    });

}


/* =====================================================
   FILTERS
===================================================== */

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


/* =====================================================
   CATEGORY BUTTONS
===================================================== */

function setupCategoryButtons() {

    document.querySelectorAll(".category-card").forEach(card => {

        card.addEventListener("click", () => {

            activeCategory = card.dataset.category || "";

            const filter = document.getElementById("categoryFilter");

            if (filter) filter.value = activeCategory;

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


/* =====================================================
   SEARCH + FILTER ENGINE
===================================================== */

async function applyFilters() {

    const locationInput = document.getElementById("locationFilter");

    const locality = locationInput?.value.trim().toLowerCase() || "";

    let results = [...allBusinesses];

    if (activeCategory) {

        results = results.filter(business =>
            normalise(business.category).includes(
                normalise(activeCategory)
            )
        );

    }

    if (locality) {

        results = results.filter(business =>
            normalise(business.address).includes(normalise(locality))
        );

    }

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

            results = results.filter(business =>
                searchIds.has(String(business.id))
            );

        } catch (error) {

            console.error("Database search error:", error);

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


/* =====================================================
   NORMALISE SEARCH TEXT
===================================================== */

function normalise(value) {

    return String(value || "")
        .normalize("NFKC")
        .toLocaleLowerCase("hi-IN")
        .trim()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ");

}


/* =====================================================
   CLEAR FILTERS
===================================================== */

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


/* =====================================================
   RENDER BUSINESS CARDS
===================================================== */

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
            ? `<img class="business-card-image" src="${escapeHTML(image)}"
                 alt="${escapeHTML(business.business_name)}" loading="lazy">`
            : `<div class="business-card-image"></div>`;

        card.innerHTML = `

            ${imageMarkup}

            <div class="business-card-body">

                <span class="business-card-category">
                    ${escapeHTML(business.category || "Local Business")}
                </span>

                <h3>${escapeHTML(business.business_name)}</h3>

                <p>${escapeHTML(shorten(business.description, 105))}</p>

                <div class="business-card-address">
                    📍 ${escapeHTML(business.address || "Address not provided")}
                </div>

                <div class="business-card-actions">

                    <button
                        class="view-business-button"
                        type="button"
                        data-business-id="${business.id}">
                        View Details
                    </button>

                    ${
                        phone
                        ? `<a class="contact-business-button"
                             href="tel:${escapeHTML(phone)}">Contact</a>`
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


/* =====================================================
   BUSINESS MODAL
===================================================== */

function setupModal() {

    const modal = document.getElementById("businessModal");

    document.getElementById("closeBusinessModal")
        ?.addEventListener("click", () => {
            if (modal) modal.hidden = true;
        });

    modal?.addEventListener("click", event => {
        if (event.target === modal) modal.hidden = true;
    });

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            [
                "businessModal",
                "customerAccountModal",
                "cartModal",
                "checkoutModal",
                "customerProfileModal"
            ].forEach(id => {
                const element = document.getElementById(id);
                if (element) element.hidden = true;
            });

        }

    });

    document.getElementById("closeCustomerAccount")
        ?.addEventListener("click", () => closeModal("customerAccountModal"));

    document.getElementById("closeCartModal")
        ?.addEventListener("click", () => closeModal("cartModal"));

    document.getElementById("closeCheckoutModal")
        ?.addEventListener("click", () => closeModal("checkoutModal"));

    document.getElementById("closeCustomerProfile")
        ?.addEventListener("click", () => closeModal("customerProfileModal"));

}


function closeModal(id) {

    const modal = document.getElementById(id);

    if (modal) modal.hidden = true;

}


/* =====================================================
   BUSINESS DETAILS + PRODUCTS + REVIEWS
===================================================== */

async function openBusiness(id) {

    const business = allBusinesses.find(
        item => String(item.id) === String(id)
    );

    if (!business) return;

    const modal = document.getElementById("businessModal");
    const content = document.getElementById("businessModalContent");

    if (!modal || !content) return;

    currentReviewBusinessId = business.id;

    const image = business.displayImage
        ? safeUrl(business.displayImage)
        : "";

    const phone = cleanPhone(business.phone);

    // WhatsApp links require digits only.
    const whatsapp = String(
        business.whatsapp || business.phone || ""
    ).replace(/\D/g, "");

    const mapsQuery = encodeURIComponent(
        business.address || business.business_name
    );

    const gallery = (business.photos || [])
        .map(photo => {

            const photoUrl = safeUrl(photo.image_url);

            if (!photoUrl) return "";

            return `
                <img
                    src="${escapeHTML(photoUrl)}"
                    alt="${escapeHTML(photo.caption || business.business_name)}"
                    loading="lazy">
            `;

        }).join("");

    content.innerHTML = `

        ${image
            ? `<img src="${escapeHTML(image)}"
                 alt="${escapeHTML(business.business_name)}">`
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
                ? `<a class="view-business-button"
                     href="tel:${escapeHTML(phone)}">Call Business</a>`
                : ""
            }

            ${
                whatsapp
                ? `<a class="contact-business-button"
                     href="https://wa.me/${whatsapp}"
                     target="_blank" rel="noopener noreferrer">WhatsApp</a>`
                : ""
            }

            <a class="contact-business-button"
               href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}"
               target="_blank" rel="noopener noreferrer">
               Directions
            </a>

        </div>

        ${gallery
            ? `<h3>Business Gallery</h3>
               <div class="business-gallery">${gallery}</div>`
            : ""
        }

        ${
            business.website
            ? `<p><a href="${escapeHTML(safeWebsite(business.website))}"
                 target="_blank" rel="noopener noreferrer">Visit Website</a></p>`
            : ""
        }

        <hr>

        <section id="businessProductsSection">
            <h3>Available Products</h3>
            <p>Loading products...</p>
        </section>

        <hr>

        <section id="businessReviewsSection">
            <h3>Customer Reviews</h3>
            <p>Loading reviews...</p>
        </section>

    `;

    modal.hidden = false;

    await loadBusinessProducts(business.id);
    await loadBusinessReviews(business.id);

}


/* =====================================================
   LOAD PRODUCTS
===================================================== */

async function loadBusinessProducts(businessId) {

    const section = document.getElementById("businessProductsSection");

    if (!section) return;

    try {

        const { data, error } = await supabaseClient
            .from("products")
            .select("id,business_id,product_name,description,price,image_url,is_available")
            .eq("business_id", businessId)
            .eq("is_available", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data || !data.length) {

            section.innerHTML = `
                <h3>Available Products</h3>
                <p>This business has not listed any products yet.</p>
            `;

            return;

        }

        section.innerHTML = `
            <h3>Available Products</h3>
            <div class="product-list">
                ${data.map(product => renderProduct(product)).join("")}
            </div>
        `;

        section.querySelectorAll(".add-to-cart-button").forEach(button => {

            button.addEventListener("click", () => {

                const product = data.find(
                    item => String(item.id) === button.dataset.productId
                );

                if (product) addToCart(product);

            });

        });

    } catch (error) {

        console.error("Product loading error:", error);

        section.innerHTML = `
            <h3>Available Products</h3>
            <p>Products could not be loaded right now.</p>
        `;

    }

}


function renderProduct(product) {

    const image = product.image_url
        ? safeUrl(product.image_url)
        : "";

    return `

        <article class="product-card">

            ${
                image
                ? `<img src="${escapeHTML(image)}"
                     alt="${escapeHTML(product.product_name)}"
                     loading="lazy">`
                : ""
            }

            <h4>${escapeHTML(product.product_name)}</h4>

            <p>${escapeHTML(product.description || "")}</p>

            <strong>₹${Number(product.price).toFixed(2)}</strong>

            <button
                type="button"
                class="primary-button add-to-cart-button"
                data-product-id="${product.id}">
                Add to Cart
            </button>

        </article>

    `;

}


/* =====================================================
   CUSTOMER AUTHENTICATION
===================================================== */

function setupCustomerAccount() {

    document.getElementById("customerAccountButton")
        ?.addEventListener("click", () => {

            if (customerUser) {
                openCustomerProfile();
            } else {
                openModal("customerAccountModal");
            }

        });

    document.getElementById("customerAuthForm")
        ?.addEventListener("submit", handleCustomerAuth);

    document.getElementById("customerAuthSwitch")
        ?.addEventListener("click", toggleCustomerAuthMode);

}


function openModal(id) {

    const modal = document.getElementById(id);

    if (modal) modal.hidden = false;

}


function toggleCustomerAuthMode() {

    isCustomerSignup = !isCustomerSignup;

    const title = document.getElementById("customerAuthTitle");
    const name = document.getElementById("customerName");
    const password = document.getElementById("customerPassword");
    const submit = document.getElementById("customerAuthSubmit");
    const switchButton = document.getElementById("customerAuthSwitch");

    if (title) {
        title.textContent = isCustomerSignup
            ? "Create Customer Account"
            : "Customer Login";
    }

    if (name) {
        name.required = isCustomerSignup;
        name.hidden = !isCustomerSignup;
    }

    if (password) {
        password.autocomplete = isCustomerSignup
            ? "new-password"
            : "current-password";
    }

    if (submit) {
        submit.textContent = isCustomerSignup ? "Create Account" : "Login";
    }

    if (switchButton) {
        switchButton.textContent = isCustomerSignup
            ? "Already have an account? Login"
            : "Create a new account";
    }

    showMessage("customerAuthMessage", "");

}


async function handleCustomerAuth(event) {

    event.preventDefault();

    const email = document.getElementById("customerEmail")?.value.trim();
    const password = document.getElementById("customerPassword")?.value;
    const fullName = document.getElementById("customerName")?.value.trim();

    const submit = document.getElementById("customerAuthSubmit");

    if (!email || !password) return;

    if (isCustomerSignup && !fullName) {
        showMessage("customerAuthMessage", "Please enter your full name.");
        return;
    }

    if (submit) submit.disabled = true;

    showMessage(
        "customerAuthMessage",
        isCustomerSignup ? "Creating your account..." : "Logging in..."
    );

    try {

        if (isCustomerSignup) {

            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: fullName
                    }
                }
            });

            if (error) throw error;

            if (data.user && data.session) {

                customerSession = data.session;
                customerUser = data.user;

                await saveCustomerProfile(fullName);

                updateCustomerButton();

                closeModal("customerAccountModal");

            } else {

                showMessage(
                    "customerAuthMessage",
                    "Account created. Please verify your email if requested, then log in."
                );

            }

        } else {

            const { data, error } = await supabaseClient.auth
                .signInWithPassword({
                    email,
                    password
                });

            if (error) throw error;

            customerSession = data.session;
            customerUser = data.user;

            await saveCustomerProfile(
                customerUser.user_metadata?.full_name || ""
            );

            updateCustomerButton();

            closeModal("customerAccountModal");

        }

    } catch (error) {

        console.error("Customer authentication error:", error);

        showMessage(
            "customerAuthMessage",
            error.message || "Authentication failed. Please try again."
        );

    } finally {

        if (submit) submit.disabled = false;

    }

}


/* =====================================================
   RESTORE CUSTOMER SESSION
===================================================== */

async function restoreCustomerSession() {

    try {

        const { data, error } = await supabaseClient.auth.getSession();

        if (error) throw error;

        customerSession = data.session;
        customerUser = data.session?.user || null;

        updateCustomerButton();

    } catch (error) {

        console.error("Session restoration error:", error);

    }

}


/* =====================================================
   SAVE CUSTOMER PROFILE
===================================================== */

async function saveCustomerProfile(fullName) {

    if (!customerUser) return;

    const profileName =
        fullName ||
        customerUser.user_metadata?.full_name ||
        customerUser.email?.split("@")[0] ||
        "Customer";

    const { error } = await supabaseClient
        .from("customer_profiles")
        .upsert({
            user_id: customerUser.id,
            full_name: profileName
        }, {
            onConflict: "user_id"
        });

    if (error) {
        console.error("Customer profile saving error:", error);
    }

}


function updateCustomerButton() {

    const button = document.getElementById("customerAccountButton");

    if (!button) return;

    button.textContent = customerUser
        ? "My Account"
        : "Login / Register";

}


/* =====================================================
   CUSTOMER PROFILE + ORDER HISTORY
===================================================== */

function setupCustomerProfile() {

    document.getElementById("customerLogoutButton")
        ?.addEventListener("click", customerLogout);

}


async function openCustomerProfile() {

    if (!customerUser) {
        openModal("customerAccountModal");
        return;
    }

    openModal("customerProfileModal");

    const details = document.getElementById("customerProfileDetails");

    if (details) {

        details.innerHTML = `
            <p><strong>Email:</strong>
            ${escapeHTML(customerUser.email || "")}</p>
        `;

    }

    await loadCustomerOrders();

}


async function loadCustomerOrders() {

    const container = document.getElementById("customerOrderHistory");

    if (!container || !customerUser) return;

    container.innerHTML = "<p>Loading your orders...</p>";

    try {

        const { data, error } = await supabaseClient
            .from("orders")
            .select(`
                id,
                business_id,
                customer_name,
                customer_phone,
                pickup_address,
                notes,
                fulfilment_type,
                payment_method,
                payment_status,
                order_status,
                total_amount,
                created_at,
                order_items (
                    id,
                    product_name,
                    unit_price,
                    quantity,
                    line_total
                )
            `)
            .eq("customer_id", customerUser.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        if (!data || !data.length) {

            container.innerHTML = "<p>You have not placed any orders yet.</p>";

            return;

        }

        container.innerHTML = data.map(order => `

            <article class="customer-order-card">

                <h4>Order #${order.id}</h4>

                <p><strong>Date:</strong>
                ${escapeHTML(formatDate(order.created_at))}</p>

                <p><strong>Status:</strong>
                ${escapeHTML(order.order_status)}</p>

                <p><strong>Payment:</strong>
                Pay at Pickup</p>

                <p><strong>Total:</strong>
                ₹${Number(order.total_amount).toFixed(2)}</p>

                <p><strong>Pickup Address:</strong>
                ${escapeHTML(order.pickup_address || "Not provided")}</p>

                <div>
                    ${(order.order_items || []).map(item => `
                        <p>
                            ${escapeHTML(item.product_name)}
                            × ${item.quantity}
                            — ₹${Number(item.line_total).toFixed(2)}
                        </p>
                    `).join("")}
                </div>

            </article>

        `).join("");

    } catch (error) {

        console.error("Order history error:", error);

        container.innerHTML = `
            <p>Unable to load your orders right now.</p>
        `;

    }

}


/* =====================================================
   CUSTOMER LOGOUT
===================================================== */

async function customerLogout() {

    try {

        const { error } = await supabaseClient.auth.signOut();

        if (error) throw error;

        customerSession = null;
        customerUser = null;

        updateCustomerButton();

        closeModal("customerProfileModal");

        showMessage(
            "customerAuthMessage",
            "You have been logged out."
        );

    } catch (error) {

        console.error("Logout error:", error);

        alert("Unable to log out. Please try again.");

    }

}


/* =====================================================
   SHOPPING CART
===================================================== */

function setupCart() {

    document.getElementById("openCartButton")
        ?.addEventListener("click", () => {

            renderCart();

            openModal("cartModal");

        });

    document.getElementById("checkoutButton")
        ?.addEventListener("click", beginCheckout);

}


function addToCart(product) {

    if (
        cartBusinessId !== null &&
        String(cartBusinessId) !== String(product.business_id)
    ) {

        const confirmClear = confirm(
            "Your cart contains products from another business. " +
            "Clear the cart and add this product?"
        );

        if (!confirmClear) return;

        cart = [];

    }

    cartBusinessId = product.business_id;

    const existing = cart.find(
        item => String(item.id) === String(product.id)
    );

    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({
            id: product.id,
            business_id: product.business_id,
            product_name: product.product_name,
            price: Number(product.price),
            image_url: product.image_url,
            quantity: 1
        });
    }

    updateCartCount();

    renderCart();

}


function updateCartCount() {

    const count = document.getElementById("cartCount");

    if (!count) return;

    count.textContent = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

}


function renderCart() {

    const itemsContainer = document.getElementById("cartItems");
    const summary = document.getElementById("cartSummary");
    const checkoutButton = document.getElementById("checkoutButton");

    if (!itemsContainer || !summary) return;

    if (!cart.length) {

        itemsContainer.innerHTML = "<p>Your cart is currently empty.</p>";

        summary.innerHTML = "";

        if (checkoutButton) checkoutButton.disabled = true;

        return;

    }

    if (checkoutButton) checkoutButton.disabled = false;

    itemsContainer.innerHTML = cart.map(item => `

        <article class="cart-item">

            <div>
                <strong>${escapeHTML(item.product_name)}</strong>
                <p>₹${item.price.toFixed(2)} each</p>
            </div>

            <div class="cart-item-controls">

                <button type="button"
                    data-action="decrease"
                    data-id="${item.id}">−</button>

                <span>${item.quantity}</span>

                <button type="button"
                    data-action="increase"
                    data-id="${item.id}">+</button>

                <button type="button"
                    data-action="remove"
                    data-id="${item.id}">Remove</button>

            </div>

        </article>

    `).join("");

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    summary.innerHTML = `
        <h3>Total: ₹${total.toFixed(2)}</h3>
        <p>Payment method: Pay at Pickup</p>
    `;

    itemsContainer.querySelectorAll("button").forEach(button => {

        button.addEventListener("click", () => {

            updateCartItem(
                button.dataset.id,
                button.dataset.action
            );

        });

    });

}


function updateCartItem(productId, action) {

    const item = cart.find(
        product => String(product.id) === String(productId)
    );

    if (!item) return;

    if (action === "increase") item.quantity += 1;

    if (action === "decrease") item.quantity -= 1;

    if (action === "remove" || item.quantity <= 0) {

        cart = cart.filter(
            product => String(product.id) !== String(productId)
        );

    }

    if (!cart.length) cartBusinessId = null;

    updateCartCount();

    renderCart();

}


/* =====================================================
   CHECKOUT
===================================================== */

function setupCheckout() {

    document.getElementById("checkoutForm")
        ?.addEventListener("submit", placeCustomerOrder);

}


function beginCheckout() {

    if (!cart.length) return;

    closeModal("cartModal");

    if (!customerUser) {

        openModal("customerAccountModal");

        showMessage(
            "customerAuthMessage",
            "Please log in or create an account before placing your order."
        );

        return;

    }

    const nameInput = document.getElementById("checkoutName");

    if (nameInput) {
        nameInput.value =
            customerUser.user_metadata?.full_name || "";
    }

    openModal("checkoutModal");

}


async function placeCustomerOrder(event) {

    event.preventDefault();

    if (!customerUser) {

        showMessage(
            "checkoutMessage",
            "Please log in before placing your order."
        );

        return;

    }

    if (!cart.length || !cartBusinessId) {

        showMessage("checkoutMessage", "Your cart is empty.");

        return;

    }

    const name = document.getElementById("checkoutName")?.value.trim();
    const phone = document.getElementById("checkoutPhone")?.value.trim();
    const address = document.getElementById("checkoutAddress")?.value.trim();
    const notes = document.getElementById("checkoutNotes")?.value.trim();

    const submitButton = document.getElementById("placeOrderButton");

    if (!name || !phone || !address) {

        showMessage(
            "checkoutMessage",
            "Please complete all required fields."
        );

        return;

    }

    if (!/^[0-9]{10}$/.test(phone)) {

        showMessage(
            "checkoutMessage",
            "Please enter a valid 10-digit mobile number."
        );

        return;

    }

    if (submitButton) submitButton.disabled = true;

    showMessage("checkoutMessage", "Placing your order...");

    try {

        const orderItems = cart.map(item => ({
            product_id: item.id,
            quantity: item.quantity
        }));

        const { data, error } = await supabaseClient.rpc(
            "place_order_with_pickup_address",
            {
                p_business_id: cartBusinessId,
                p_customer_name: name,
                p_customer_phone: phone,
                p_items: orderItems,
                p_notes: notes || null,
                p_pickup_address: address
            }
        );

        if (error) throw error;

        cart = [];
        cartBusinessId = null;

        updateCartCount();
        renderCart();

        closeModal("checkoutModal");

        alert(
            "Your order has been placed successfully!\n" +
            "Order ID: " + data
        );

        await openCustomerProfile();

    } catch (error) {

        console.error("Order placement error:", error);

        showMessage(
            "checkoutMessage",
            error.message || "Unable to place your order. Please try again."
        );

    } finally {

        if (submitButton) submitButton.disabled = false;

    }

}


/* =====================================================
   REVIEWS
===================================================== */

async function loadBusinessReviews(businessId) {

    const section = document.getElementById("businessReviewsSection");

    if (!section) return;

    try {

        const { data, error } = await supabaseClient
            .from("reviews")
            .select("id,customer_id,rating,review_text,created_at")
            .eq("business_id", businessId)
            .order("created_at", { ascending: false });

        if (error) throw error;

        const reviews = data || [];

        const average = reviews.length
            ? (
                reviews.reduce((sum, review) => sum + review.rating, 0) /
                reviews.length
            ).toFixed(1)
            : "No ratings";

        section.innerHTML = `

            <h3>Customer Reviews</h3>

            <p>
                <strong>${average}</strong>
                ${reviews.length ? ` / 5 (${reviews.length} reviews)` : ""}
            </p>

            <div id="reviewList">

                ${
                    reviews.length
                    ? reviews.map(review => `

                        <article class="review-card">

                            <p>${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</p>

                            <p>${escapeHTML(review.review_text)}</p>

                            <small>${escapeHTML(formatDate(review.created_at))}</small>

                            ${
                                customerUser &&
                                String(review.customer_id) === String(customerUser.id)
                                ? `
                                    <button type="button"
                                        class="edit-review-button"
                                        data-review-id="${review.id}">
                                        Edit
                                    </button>

                                    <button type="button"
                                        class="delete-review-button"
                                        data-review-id="${review.id}">
                                        Delete
                                    </button>
                                `
                                : ""
                            }

                        </article>

                    `).join("")
                    : "<p>No reviews yet. Be the first to review this business.</p>"
                }

            </div>

            <div class="review-form-container">

                <h4>Write a Review</h4>

                <form id="customerReviewForm">

                    <label for="reviewRating">Rating</label>

                    <select id="reviewRating" required>
                        <option value="">Choose rating</option>
                        <option value="5">5 - Excellent</option>
                        <option value="4">4 - Very Good</option>
                        <option value="3">3 - Good</option>
                        <option value="2">2 - Fair</option>
                        <option value="1">1 - Poor</option>
                    </select>

                    <label for="reviewText">Your Review</label>

                    <textarea id="reviewText"
                        rows="3"
                        maxlength="2000"
                        required></textarea>

                    <button type="submit" class="primary-button">
                        Submit Review
                    </button>

                    <p id="reviewMessage" aria-live="polite"></p>

                </form>

            </div>

        `;

        section.querySelector("#customerReviewForm")
            ?.addEventListener("submit", submitCustomerReview);

        section.querySelectorAll(".edit-review-button")
            .forEach(button => {

                button.addEventListener("click", () => {

                    const review = reviews.find(
                        item => String(item.id) === button.dataset.reviewId
                    );

                    if (!review) return;

                    section.querySelector("#reviewRating").value = review.rating;
                    section.querySelector("#reviewText").value = review.review_text;

                    section.querySelector("#customerReviewForm")
                        .dataset.editingId = review.id;

                });

            });

        section.querySelectorAll(".delete-review-button")
            .forEach(button => {

                button.addEventListener("click", () => {
                    deleteCustomerReview(button.dataset.reviewId);
                });

            });

    } catch (error) {

        console.error("Review loading error:", error);

        section.innerHTML = `
            <h3>Customer Reviews</h3>
            <p>Reviews could not be loaded right now.</p>
        `;

    }

}


/* =====================================================
   SUBMIT / EDIT REVIEW
===================================================== */

async function submitCustomerReview(event) {

    event.preventDefault();

    if (!customerUser) {

        showMessage(
            "reviewMessage",
            "Please log in to submit a review."
        );

        openModal("customerAccountModal");

        return;

    }

    const form = event.currentTarget;

    const rating = Number(document.getElementById("reviewRating").value);
    const reviewText = document.getElementById("reviewText").value.trim();

    if (!rating || rating < 1 || rating > 5 || !reviewText) {

        showMessage(
            "reviewMessage",
            "Please select a rating and write your review."
        );

        return;

    }

    const editingId = form.dataset.editingId;

    try {

        let query;

        if (editingId) {

            query = supabaseClient
                .from("reviews")
                .update({
                    rating,
                    review_text: reviewText,
                    updated_at: new Date().toISOString()
                })
                .eq("id", editingId)
                .eq("customer_id", customerUser.id);

        } else {

            query = supabaseClient
                .from("reviews")
                .insert({
                    business_id: currentReviewBusinessId,
                    customer_id: customerUser.id,
                    rating,
                    review_text: reviewText
                });

        }

        const { error } = await query;

        if (error) throw error;

        await loadBusinessReviews(currentReviewBusinessId);

    } catch (error) {

        console.error("Review submission error:", error);

        showMessage(
            "reviewMessage",
            error.message ||
            "You may need a completed order from this business before reviewing."
        );

    }

}


/* =====================================================
   DELETE REVIEW
===================================================== */

async function deleteCustomerReview(reviewId) {

    if (!customerUser) return;

    const confirmed = confirm("Are you sure you want to delete your review?");

    if (!confirmed) return;

    try {

        const { error } = await supabaseClient
            .from("reviews")
            .delete()
            .eq("id", reviewId)
            .eq("customer_id", customerUser.id);

        if (error) throw error;

        await loadBusinessReviews(currentReviewBusinessId);

    } catch (error) {

        console.error("Review deletion error:", error);

        alert(error.message || "Unable to delete review.");

    }

}


/* =====================================================
   NEAR ME
===================================================== */

function setupNearMe() {

    document.getElementById("nearMeButton")
        ?.addEventListener("click", findBusinessesNearMe);

}


function findBusinessesNearMe() {

    if (!navigator.geolocation) {

        showMessage(
            "locationMessage",
            "Location services are not supported by this browser."
        );

        return;

    }

    showMessage(
        "locationMessage",
        "Please allow location access to find nearby businesses."
    );

    navigator.geolocation.getCurrentPosition(

        position => {

            customerLocation = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude
            };

            const sorted = [...currentBusinesses].sort((a, b) => {

                const aHasLocation =
                    a.latitude !== null && a.longitude !== null;

                const bHasLocation =
                    b.latitude !== null && b.longitude !== null;

                if (aHasLocation && !bHasLocation) return -1;
                if (!aHasLocation && bHasLocation) return 1;

                if (!aHasLocation && !bHasLocation) return 0;

                return calculateDistance(
                    customerLocation.latitude,
                    customerLocation.longitude,
                    a.latitude,
                    a.longitude
                ) - calculateDistance(
                    customerLocation.latitude,
                    customerLocation.longitude,
                    b.latitude,
                    b.longitude
                );

            });

            renderBusinesses(sorted);

            showMessage(
                "locationMessage",
                "Businesses are now sorted by proximity where location data is available."
            );

            document.getElementById("explore")?.scrollIntoView({
                behavior: "smooth"
            });

        },

        error => {

            console.warn("Location error:", error);

            showMessage(
                "locationMessage",
                "Location access was unavailable. You can still browse all businesses."
            );

        },

        {
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 60000
        }

    );

}


function calculateDistance(lat1, lon1, lat2, lon2) {

    const toRadians = degrees => degrees * Math.PI / 180;

    const earthRadius = 6371;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return earthRadius * 2 *
        Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

}


/* =====================================================
   UI HELPERS
===================================================== */

function showMessage(id, message) {

    const element = document.getElementById(id);

    if (element) element.textContent = message;

}


function formatDate(value) {

    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });

}


/* =====================================================
   SECURITY + GENERAL UTILITIES
===================================================== */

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
