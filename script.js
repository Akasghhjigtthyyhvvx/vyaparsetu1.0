const businesses = [
  {id:1,name:"Aarogya Care Pharmacy",category:"pharmacy",label:"Pharmacy / Dispensary",icon:"✚",desc:"Sample local pharmacy profile for the V1.0 demo market.",area:"Demo Market",hours:"9:00 AM – 10:00 PM",price:"₹",lat:25.5941,lng:85.1376},
  {id:2,name:"The Local Plate",category:"food",label:"Food & Restaurant",icon:"🍴",desc:"Sample neighbourhood food business profile.",area:"Demo Market",hours:"11:00 AM – 10:30 PM",price:"₹₹",lat:25.6000,lng:85.1200},
  {id:3,name:"Setu Engineering Works",category:"repair",label:"Repair & Engineering",icon:"⚙",desc:"Sample repair and engineering service profile.",area:"Demo Market",hours:"9:00 AM – 7:00 PM",price:"₹₹",lat:25.5850,lng:85.1450},
  {id:4,name:"Bridgeview Stay",category:"hotel",label:"Hotel / Accommodation",icon:"⌂",desc:"Sample accommodation listing for demonstration.",area:"Demo Market",hours:"Open 24 hours",price:"₹₹₹",lat:25.6100,lng:85.1300},
  {id:5,name:"NextGen Electronics",category:"electronics",label:"Electronics",icon:"▣",desc:"Sample electronics store profile.",area:"Demo Market",hours:"10:00 AM – 9:00 PM",price:"₹₹",lat:25.5900,lng:85.1250},
  {id:6,name:"Fresh Basket Market",category:"food",label:"Grocery / Daily Needs",icon:"▦",desc:"Sample local grocery and daily-needs profile.",area:"Demo Market",hours:"7:00 AM – 10:00 PM",price:"₹₹",lat:25.5980,lng:85.1400}
];

const grid = document.getElementById("businessGrid");
const searchInput = document.getElementById("searchInput");
const modalBackdrop = document.getElementById("modalBackdrop");
const modalContent = document.getElementById("modalContent");

function render(list){
  if(!list.length){
    grid.innerHTML = `<div style="grid-column:1/-1;padding:35px;border:1px dashed #ccd2db;border-radius:18px;text-align:center;color:#718096">No demo businesses match that search yet. Try another category or search term.</div>`;
    return;
  }
  grid.innerHTML = list.map(b=>`
    <article class="business-card">
      <div class="biz-top"><div class="biz-icon">${b.icon}</div><span class="demo-badge">DEMO • SAMPLE</span></div>
      <h3>${b.name}</h3>
      <div class="category">${b.label}</div>
      <p class="biz-desc">${b.desc}</p>
      <div class="biz-meta"><span class="meta">◉ ${b.area}</span><span class="meta">◷ ${b.hours}</span><span class="meta">${b.price}</span></div>
      <div class="biz-actions">
        <button onclick="openBusiness(${b.id})">View Profile</button>
        <a class="map-link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.name + ' ' + b.area)}">Maps ↗</a>
      </div>
    </article>
  `).join("");
}

function openBusiness(id){
  const b = businesses.find(x=>x.id===id);
  modalContent.innerHTML = `
    <div class="modal-kicker">DEMO • SAMPLE BUSINESS</div>
    <h2 class="modal-title" id="modalTitle">${b.name}</h2>
    <p class="modal-detail">${b.label} · ${b.area}</p>
    <p class="modal-detail">${b.desc}</p>
    <div class="modal-list">
      <div><b>Hours</b><br>${b.hours}</div>
      <div><b>Price range</b><br>${b.price}</div>
      <div><b>Products / services</b><br>Demo content</div>
      <div><b>Reviews</b><br>Coming Soon</div>
      <div><b>WhatsApp</b><br>Coming Soon</div>
      <div><b>Business owner</b><br>Coming Soon</div>
    </div>
    <a class="modal-map" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.name + ' ' + b.area)}">Open in Google Maps ↗</a>
  `;
  modalBackdrop.classList.add("show");
}
window.openBusiness = openBusiness;

function applySearch(){
  const q = searchInput.value.trim().toLowerCase();
  const active = document.querySelector(".filter.active")?.dataset.filter || "all";
  const result = businesses.filter(b => {
    const matchesFilter = active === "all" || b.category === active;
    const hay = `${b.name} ${b.label} ${b.desc} ${b.area}`.toLowerCase();
    return matchesFilter && (!q || hay.includes(q));
  });
  render(result);
  document.getElementById("businesses").scrollIntoView({behavior:"smooth"});
}
document.getElementById("searchBtn").addEventListener("click", applySearch);
searchInput.addEventListener("keydown", e => { if(e.key==="Enter") applySearch(); });

document.querySelectorAll(".filter").forEach(btn=>{
  btn.addEventListener("click",()=>{
    document.querySelectorAll(".filter").forEach(x=>x.classList.remove("active"));
    btn.classList.add("active");
    const q=searchInput.value.trim().toLowerCase();
    const result=businesses.filter(b=>{
      const mf=btn.dataset.filter==="all"||b.category===btn.dataset.filter;
      return mf && (!q || `${b.name} ${b.label} ${b.desc}`.toLowerCase().includes(q));
    });
    render(result);
  });
});

document.getElementById("modalClose").addEventListener("click",()=>modalBackdrop.classList.remove("show"));
modalBackdrop.addEventListener("click",e=>{if(e.target===modalBackdrop)modalBackdrop.classList.remove("show")});

document.getElementById("menuBtn").addEventListener("click",()=>{
  document.getElementById("mainNav").classList.toggle("open");
});
document.querySelectorAll("#mainNav a").forEach(a=>a.addEventListener("click",()=>document.getElementById("mainNav").classList.remove("open")));

document.getElementById("locationBtn").addEventListener("click",()=>{
  const status=document.getElementById("locationStatus");
  if(!navigator.geolocation){
    status.textContent="Location is not supported by this browser.";
    return;
  }
  status.textContent="Requesting your location…";
  navigator.geolocation.getCurrentPosition(
    pos=>{
      status.textContent=`Location detected. Nearby discovery will expand in a future release.`;
    },
    ()=>{status.textContent="Location permission was not granted. Demo market remains available."},
    {enableHighAccuracy:true,timeout:8000}
  );
});

render(businesses);
