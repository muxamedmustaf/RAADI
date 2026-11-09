// قاموس الترجمات
const translations = {
  ar: {
    title: "سوقنا | منصة الإعلانات والبيع المباشر",
    searchPlaceholder: "ابحث عن هاتف، سيارة، مواشي، مدينة...",
    btnAdd: "➕ أضف إعلان",
    catAll: "🏠 الكل", catElec: "📱 إلكترونيات", catCars: "🚗 سيارات", catLivestock: "🐑 مواشي", catRealEstate: "🏢 عقارات", catServices: "🛠️ خدمات",
    footerTitle: "سوقنا للإعلانات",
    footerDesc: "منصة سريعة ومباشرة للبيع والشراء والتواصل الآمن.",
    footerAdminSupport: "📞 دعم وتواصل الإدارة:",
    adminWhatsApp: "تواصل مع الإدارة عبر واتساب"
  },
  so: {
    title: "Suuqayada | Barta Xayeysiiska iyo Iibka Tooska ah",
    searchPlaceholder: "Raadi taleefon, gaari, xoolo, magaalo...",
    btnAdd: "➕ Ku dar Xayeysiis",
    catAll: "🏠 Dhammaan", catElec: "📱 Aaladaha", catCars: "🚗 Baabuurta", catLivestock: "🐑 Xoolaha", catRealEstate: "🏢 Guryaha", catServices: "🛠️ Adeegyada",
    footerTitle: "Suuqayada Xayeysiiska",
    footerDesc: "Madal degdeg ah oo toos ah oo loogu talagalay iibka iyo xiriirka amaanka.",
    footerAdminSupport: "📞 Taageerada Maamulka:",
    adminWhatsApp: "La xiriir Maamulka WhatsApp"
  },
  en: {
    title: "Souqna | Classifieds & Direct Marketplace",
    searchPlaceholder: "Search for phone, car, livestock, city...",
    btnAdd: "➕ Add Listing",
    catAll: "🏠 All", catElec: "📱 Electronics", catCars: "🚗 Cars", catLivestock: "🐑 Livestock", catRealEstate: "🏢 Real Estate", catServices: "🛠️ Services",
    footerTitle: "Souqna Ads",
    footerDesc: "A fast and direct platform for buying, selling, and secure communication.",
    footerAdminSupport: "📞 Admin Support:",
    adminWhatsApp: "Contact Admin via WhatsApp"
  }
};

function changeLanguage(lang) {
  localStorage.setItem('site_lang', lang);
  const t = translations[lang] || translations.ar;
  
  document.getElementById('pageTitle').textContent = t.title;
  document.getElementById('searchInput').placeholder = t.searchPlaceholder;
  document.getElementById('btnAddListing').textContent = t.btnAdd;
  document.getElementById('catAll').textContent = t.catAll;
  document.getElementById('catElec').textContent = t.catElec;
  document.getElementById('catCars').textContent = t.catCars;
  document.getElementById('catLivestock').textContent = t.catLivestock;
  document.getElementById('catRealEstate').textContent = t.catRealEstate;
  document.getElementById('catServices').textContent = t.catServices;
  document.getElementById('footerTitle').textContent = t.footerTitle;
  document.getElementById('footerDesc').textContent = t.footerDesc;
  document.getElementById('footerAdminSupport').textContent = t.footerAdminSupport;
  
  if (lang === 'en') {
    document.getElementById('htmlRoot').setAttribute('dir', 'ltr');
    document.getElementById('htmlRoot').setAttribute('lang', 'en');
  } else {
    document.getElementById('htmlRoot').setAttribute('dir', 'rtl');
    document.getElementById('htmlRoot').setAttribute('lang', lang);
  }
}
