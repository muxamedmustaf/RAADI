(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const FALLBACK_CONFIG = {
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    ADMIN_PHONE: '252907941910',
    PAYMENT_NUMBER: '0025297941910',
    PAYMENT_NAME: 'MAXAMED MUSTAF ABDI',
    DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=90'
  };

  function getCfg() {
    return typeof CONFIG !== 'undefined' && CONFIG
      ? { ...FALLBACK_CONFIG, ...CONFIG }
      : FALLBACK_CONFIG;
  }

  const state = {
    language: 'en',
    listings: [],
    search: '',
    category: '',
    sort: 'newest',
    angleFiles: [null, null, null, null],
    anglePreviewUrls: ['', '', '', ''],
    selectedImages: [],
    selectedInvoice: null,
    invoicePreviewUrl: '',
    loading: false,
    adminActive: false,
    adminFilterMode: 'all',
    previewBlobUrls: []
  };

  const LANG = {
    en: {
      pageTitle: 'Iska Iibi | Classifieds & Direct Marketplace',
      logoText: 'Iska Iibi',
      search: 'Search for phone, car, livestock, store, city...',
      add: 'Add Listing',
      addSub: 'Enter item details clearly to attract buyers',
      all: 'All',
      electronics: 'Electronics',
      cars: 'Cars',
      livestock: 'Livestock',
      realEstate: 'Real Estate',
      services: 'Services',
      usd: 'Dollar ($)',
      sos: 'Somali Shilling (SOS)',
      etb: 'Ethiopian Birr (ETB)',
      newest: 'Newest First',
      low: 'Price: Low to High',
      high: 'Price: High to Low',
      loading: 'Loading listings...',
      empty: 'No listings have been published yet.',
      noResults: 'No matching listings found.',
      details: 'View Details',
      contact: 'WhatsApp Seller',
      image: 'Item Images (4 Sides)',
      side1: 'Side 1 (Front)',
      side2: 'Side 2 (Right)',
      side3: 'Side 3 (Back)',
      side4: 'Side 4 (Left)',
      selected: 'Selected 4-angle images',
      remove: 'Remove',
      store: 'Store / Gallery Name',
      title: 'Listing Title',
      category: 'Category',
      location: 'City / Region',
      price: 'Price',
      currency: 'Currency',
      negotiable: 'Price is Negotiable',
      phone: 'Phone / WhatsApp',
      description: 'Description & Details',
      pin: 'Secret PIN',
      publish: 'Publish Listing Now',
      publishing: 'Publishing...',
      success: 'Your listing has been submitted successfully.',
      error: 'Something went wrong. Please try again.',
      imageError: 'Unable to upload images. Please try again.',
      imageRequired: 'Please select images for all 4 sides.',
      invoiceRequired: 'Please attach the payment invoice image.',
      imageLimit: 'You can select up to 10 images (4 angles recommended).',
      invalidImage: 'Please select valid image files.',
      viewing: 'Viewing Storefront:',
      share: 'Share Store',
      showAll: 'Show All Ads',
      logout: 'Logout',
      footerTitle: 'Iska Iibi Ads',
      footer: 'A fast and direct platform for buying, selling, and secure communication.',
      support: 'Admin Support:',
      negotiableTag: 'Negotiable',
      adminInvalid: 'Invalid admin password.',
      adminBanner: 'Admin Mode Active — You can approve, delete, hide, or mark listings as sold directly.',
      adminFilterAll: 'All (Pending + Active)',
      adminFilterPending: 'Pending Only',
      adminFilterApproved: 'Approved Only',
      adminFilterHidden: 'Hidden Only',
      adminFilterSold: 'Sold Only',
      adminPinTitle: 'Admin Control Access',
      adminPinSub: 'Enter the admin password configured in Cloudflare Runtime Variables.',
      adminPassLabel: 'Admin Password',
      adminUnlockBtn: 'Unlock Admin Panel',
      approveBtn: 'Approve Ad',
      hideBtn: 'Hide Ad',
      unhideBtn: 'Unhide Ad',
      soldBtn: 'Mark Sold',
      unsoldBtn: 'Mark Available',
      deleteBtn: 'Delete Ad',
      confirmDelete: 'Are you sure you want to permanently delete this listing?',
      pendingTag: 'Pending Approval',
      soldTag: 'Sold',
      hiddenTag: 'Hidden',
      heroTitle: 'Live Floating Showcase',
      heroSub: 'Featured storefront items in motion',
      paymentNotice: 'Confirm payment to this number before sending your listing and attach the invoice image.',
      paymentNumberLabel: 'Payment Number:',
      paymentNameLabel: 'Account Name:',
      durationLabel: 'Listing Duration',
      weekOption: '1 Week — $3 Weekly Fee',
      monthOption: '1 Month — $5 Monthly Fee',
      feeWeekText: 'Due Fee: $3 (1 Week)',
      feeMonthText: 'Due Fee: $5 (1 Month)',
      invoiceLabel: 'Invoice Image',
      postUploadTitle: 'Listing Submitted Successfully',
      postUploadBody: 'Your listing has been submitted and will be visible after fee verification',
      postUpload5Min: 'Important: Please pay the fee within 5 minutes of submission or it will be rejected.',
      postUploadWelcome: 'We deliver your message to our visitors and are pleased to serve your listing — feel free to contact us.',
      okBtn: 'OK'
    },
    so: {
      pageTitle: 'Iska Iibi | Suuqa Tooska ah ee Xayeysiisyada',
      logoText: 'Iska Iibi',
      search: 'Raadi telefoon, gaari, xoolo, dukaan ama magaalo...',
      add: 'Ku dar xayeysiis',
      addSub: 'Geli xogta alaabta si cad si iibsadayaashu u soo jiitaan',
      all: 'Dhammaan',
      electronics: 'Elektaroonig',
      cars: 'Gaadiid',
      livestock: 'Xoolo',
      realEstate: 'Guryo iyo dhul',
      services: 'Adeegyo',
      usd: 'Dollar ($)',
      sos: 'Shilin Soomaali (SOS)',
      etb: 'Birta Itoobiya (ETB)',
      newest: 'Kuwa ugu cusub',
      low: 'Qiimaha: kan ugu hooseeya',
      high: 'Qiimaha: kan ugu sarreeya',
      loading: 'Xayeysiisyada waa la soo gelinayaa...',
      empty: 'Weli xayeysiis lama soo gelin.',
      noResults: 'Wax natiijo ah lama helin.',
      details: 'Faahfaahin',
      contact: 'WhatsApp kala xiriir',
      image: 'Sawirrada badeecadda (4 Geesood)',
      side1: 'Geeska 1aad (Hore)',
      side2: 'Geeska 2aad (Midig)',
      side3: 'Geeska 3aad (Dambe)',
      side4: 'Geeska 4aad (Bidix)',
      selected: 'Sawirrada 4-ta geesood ee la doortay',
      remove: 'Ka saar',
      store: 'Magaca dukaanka',
      title: 'Cinwaanka xayeysiiska',
      category: 'Qaybta',
      location: 'Magaalada / Gobolka',
      price: 'Qiimaha',
      currency: 'Lacagta',
      negotiable: 'Qiimaha waa laga heshiin karaa',
      phone: 'Telefoon / WhatsApp',
      description: 'Faahfaahin',
      pin: 'PIN sir ah',
      publish: 'Daabac xayeysiiska',
      publishing: 'Waa la gudbinayaa...',
      success: 'Xayeysiiskaaga si guul leh ayaa loo gudbiyey.',
      error: 'Khalad ayaa dhacay. Fadlan mar kale isku day.',
      imageError: 'Sawirrada lama kaydin. Mar kale isku day.',
      imageRequired: 'Fadlan soo geli sawirrada dhammaan 4-ta geesood.',
      invoiceRequired: 'Fadlan ku lifaaq sawirka fatuuradda lacag-bixinta.',
      imageLimit: 'Waxaad dooran kartaa ugu badnaan 10 sawir (4 geesood ayaa lagu talinayaa).',
      invalidImage: 'Fadlan dooro faylal sawir ah oo sax ah.',
      viewing: 'Waxaad daawanaysaa dukaanka:',
      share: 'La wadaag dukaanka',
      showAll: 'Tus dhammaan xayeysiisyada',
      logout: 'Ka bax',
      footerTitle: 'Xayeysiisyada Iska Iibi',
      footer: 'Madasha tooska ah ee wax lagu kala iibsado laguna wada xiriiro.',
      support: 'Taageerada maamulka:',
      negotiableTag: 'Waa laga heshiin karaa',
      adminInvalid: 'Furaha maamulka waa khalad.',
      adminBanner: 'Nidaamka Maamulka waa furan yahay — waad aqbal kartaa, qarin kartaa, calaamadin kartaa iibmay, ama tirtiri kartaa.',
      adminFilterAll: 'Dhammaan (Sugaya + Firfircoon)',
      adminFilterPending: 'Kuwa Sugaya Kaliya',
      adminFilterApproved: 'Kuwa La Aqbalay Kaliya',
      adminFilterHidden: 'Kuwa Qarsan Kaliya',
      adminFilterSold: 'Kuwa Iibmay Kaliya',
      adminPinTitle: 'Gelitaanka Maamulka',
      adminPinSub: 'Geli furaha sirta ah ee maamulka ee ku kaydsan Cloudflare.',
      adminPassLabel: 'Furaha Maamulka',
      adminUnlockBtn: 'Fur Looxa Maamulka',
      approveBtn: 'Aqbal Xayeysiiska',
      hideBtn: 'Qari Xayeysiiska',
      unhideBtn: 'Muuji Xayeysiiska',
      soldBtn: 'Waa La Iibiyay',
      unsoldBtn: 'Wuu Bannaan Yahay',
      deleteBtn: 'Tirtir Xayeysiiska',
      confirmDelete: 'Ma hubtaa inaad si joogto ah u tirtirto xayeysiiskan?',
      pendingTag: 'Sugaya Aqbalid',
      soldTag: 'Waa La Iibiyay',
      hiddenTag: 'Wuu Qarsan Yahay',
      heroTitle: 'Bandhigga Sawirrada Sabaynaya',
      heroSub: 'Alaabta ugu cusub ee dukaamada',
      paymentNotice: 'Xaqiiji inaad khidmada ku bixisay lambarkan kahor intaadan dirin xayeysiiska, kuna lifaaq sawirka fatuuradda.',
      paymentNumberLabel: 'Lambarka lacag-bixinta:',
      paymentNameLabel: 'Magaca lambarka ku xiran:',
      durationLabel: 'Muddada xayeysiiska',
      weekOption: 'Usbuuc — Khidmad usbuucle ah $3',
      monthOption: 'Bil — Khidmad bille ah $5',
      feeWeekText: 'Khidmada loo baahan yahay: $3 (Usbuuc)',
      feeMonthText: 'Khidmada loo baahan yahay: $5 (Bil)',
      invoiceLabel: 'Sawirka fatuuradda',
      postUploadTitle: 'Xayeysiiskaaga waa la gudbiyay',
      postUploadBody: 'Waxaa la gudbiyay xayeysiiskaaga waxaadna arki kartaa marka aad bixiso khidmada',
      postUpload5Min: 'Ogeysiis muhiim ah: Waa inaad khidmada bixisaa muddo 5 daqiiqo ah gudahood laga bilaabo marka la gudbiyo, haddii kale waa la diidayaa.',
      postUploadWelcome: 'Waxaan fariintaada u gudbinnaa booqdayaasheena, waana ku faraxsanahay adeegga boggaaga — ha ka waaban inaad nala soo xiriirto.',
      okBtn: 'Haye'
    },
    ar: {
      pageTitle: 'إسكا إيبي | منصة الإعلانات المبوبة والتواصل المباشر',
      logoText: 'إسكا إيبي',
      search: 'ابحث عن هاتف أو سيارة أو مواشٍ أو متجر أو مدينة...',
      add: 'أضف إعلاناً',
      addSub: 'أدخل تفاصيل المنتج بوضوح لجذب المشترين',
      all: 'الكل',
      electronics: 'إلكترونيات',
      cars: 'سيارات',
      livestock: 'مواشي',
      realEstate: 'عقارات وأراضٍ',
      services: 'خدمات',
      usd: 'دولار ($)',
      sos: 'شلن صومالي (SOS)',
      etb: 'بير إثيوبي (ETB)',
      newest: 'الأحدث أولاً',
      low: 'السعر: من الأقل إلى الأعلى',
      high: 'السعر: من الأعلى إلى الأقل',
      loading: 'جارٍ تحميل الإعلانات...',
      empty: 'لا توجد إعلانات حتى الآن.',
      noResults: 'لم يتم العثور على نتائج.',
      details: 'عرض التفاصيل',
      contact: 'تواصل عبر واتساب',
      image: 'صور المنتج (4 جوانب)',
      side1: 'الجانب 1 (الأمام)',
      side2: 'الجانب 2 (اليمين)',
      side3: 'الجانب 3 (الخلف)',
      side4: 'الجانب 4 (اليسار)',
      selected: 'صور الزوايا الأربع المختارة',
      remove: 'إزالة',
      store: 'اسم المتجر أو المعرض',
      title: 'عنوان الإعلان',
      category: 'القسم',
      location: 'المدينة / المنطقة',
      price: 'السعر',
      currency: 'العملة',
      negotiable: 'السعر قابل للتفاوض',
      phone: 'الهاتف / واتساب',
      description: 'الوصف والتفاصيل',
      pin: 'الرقم السري',
      publish: 'انشر الإعلان الآن',
      publishing: 'جارٍ النشر...',
      success: 'تم إرسال إعلانك بنجاح.',
      error: 'حدث خطأ. يرجى المحاولة مرة أخرى.',
      imageError: 'تعذر رفع الصور. حاول مرة أخرى.',
      imageRequired: 'يرجى اختيار صور لجميع الجوانب الأربعة.',
      invoiceRequired: 'يرجى إرفاق صورة الفاتورة لإثبات دفع الرسوم.',
      imageLimit: 'يمكنك اختيار 10 صور كحد أقصى (يُفضل 4 زوايا).',
      invalidImage: 'يرجى اختيار ملفات صور صحيحة.',
      viewing: 'أنت تشاهد متجر:',
      share: 'مشاركة المتجر',
      showAll: 'عرض جميع الإعلانات',
      logout: 'تسجيل الخروج',
      footerTitle: 'إعلانات إسكا إيبي',
      footer: 'منصة مباشرة وسريعة للبيع والشراء والتواصل.',
      support: 'دعم الإدارة:',
      negotiableTag: 'قابل للتفاوض',
      adminInvalid: 'كلمة سر الإدارة غير صحيحة.',
      adminBanner: 'وضع الإدارة نشط — يمكنك قبول الإعلانات أو إخفاؤها أو تعليمها كـ «تم البيع» أو مسحها مباشرة.',
      adminFilterAll: 'الكل (قيد المراجعة + النشط)',
      adminFilterPending: 'قيد المراجعة فقط',
      adminFilterApproved: 'المقبولة فقط',
      adminFilterHidden: 'المخفية فقط',
      adminFilterSold: 'المباعة فقط',
      adminPinTitle: 'دخول لوحة التحكم',
      adminPinSub: 'أدخل كلمة سر الإدارة المضبوطة في متغيرات Cloudflare.',
      adminPassLabel: 'كلمة سر الإدارة',
      adminUnlockBtn: 'فتح لوحة التحكم',
      approveBtn: 'قبول الإعلان',
      hideBtn: 'إخفاء الإعلان',
      unhideBtn: 'إظهار الإعلان',
      soldBtn: 'تم البيع',
      unsoldBtn: 'متاح للبيع',
      deleteBtn: 'مسح الإعلان',
      confirmDelete: 'هل أنت متأكد من مسح هذا الإعلان نهائياً؟',
      pendingTag: 'بانتظار القبول',
      soldTag: 'تم البيع',
      hiddenTag: 'مخفي',
      heroTitle: 'واجهة العروض المتحركة والسابحة',
      heroSub: 'صور متحركة حيوية لأحدث الإعلانات المعتمدة',
      paymentNotice: 'تأكد دفع الرسوم الى هذا الرقم قبل ارسالك الاعلان وارفق صورة الفاتورة في',
      paymentNumberLabel: 'رقم الدفع:',
      paymentNameLabel: 'الاسم المرتبط بالرقم:',
      durationLabel: 'مدة الإعلان',
      weekOption: 'أسبوع — رسوم أسبوعية $3',
      monthOption: 'شهر — رسوم شهرية $5',
      feeWeekText: 'الرسوم المستحقة: $3 (أسبوع)',
      feeMonthText: 'الرسوم المستحقة: $5 (شهر)',
      invoiceLabel: 'صورة الفاتورة',
      postUploadTitle: 'تم رفع إعلانك بنجاح',
      postUploadBody: 'تم رفع اعلانك وتستطيع رؤيته بعد دفعك لرسم',
      postUpload5Min: 'تنبيه مهم: يجب دفع الرسوم بمهلة خمسة دقائق من رفع الاعلان والا سيتم رفضه.',
      postUploadWelcome: 'نحن نحمل رسالتك الى زوارنا ويسرنا بخدمة موقعك لا تتردد بالتواصل معنا،',
      okBtn: 'حسناً'
    }
  };

  const ANGLE_NAMES = {
    en: ['Front', 'Right', 'Back', 'Left'],
    so: ['Hore', 'Midig', 'Dambe', 'Bidix'],
    ar: ['الأمام', 'اليمين', 'الخلف', 'اليسار']
  };

  const CATEGORY_IDS = {
    'الكل': 'all',
    'إلكترونيات': 'electronics',
    'سيارات': 'cars',
    'مواشي': 'livestock',
    'عقارات': 'realEstate',
    'خدمات': 'services'
  };

  function injectCartonStyles() {
    if (document.getElementById('carton4dStyles')) return;
    const style = document.createElement('style');
    style.id = 'carton4dStyles';
    style.textContent = `
      .carton-4d-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1;
        perspective: 1100px;
        overflow: hidden;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.06);
        touch-action: pan-y;
        user-select: none;
      }
      .carton-4d-cube {
        width: 100%;
        height: 100%;
        position: relative;
        transform-style: preserve-3d;
        transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .carton-4d-face {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
        overflow: hidden;
        border-radius: 12px;
      }
      .carton-4d-face img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .carton-4d-controls {
        position: absolute;
        left: 8px;
        right: 8px;
        bottom: 8px;
        z-index: 6;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        pointer-events: none;
      }
      .carton-4d-btn,
      .carton-4d-dots {
        pointer-events: auto;
      }
      .carton-4d-btn {
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        border: none;
        border-radius: 8px;
        padding: 4px 9px;
        font-size: 0.78rem;
        cursor: pointer;
      }
      .carton-4d-dots {
        display: flex;
        gap: 5px;
        background: rgba(15, 23, 42, 0.65);
        padding: 4px 8px;
        border-radius: 999px;
      }
      .carton-4d-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        border: none;
        padding: 0;
        background: rgba(255, 255, 255, 0.45);
        cursor: pointer;
      }
      .carton-4d-dot.active {
        background: #fff;
        transform: scale(1.25);
      }
      .carton-4d-quarter {
        position: absolute;
        top: 8px;
        left: 8px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        font-size: 0.72rem;
        padding: 3px 8px;
        border-radius: 999px;
        pointer-events: none;
      }
      .four-sides-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-top: 8px;
      }
      .side-picker-box {
        border: 1px solid var(--border, #cbd5e1);
        border-radius: 12px;
        padding: 8px;
        background: var(--bg, #f8fafc);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .side-picker-box label {
        font-size: 0.8rem;
        font-weight: 700;
        margin: 0;
      }
      .side-picker-box input[type="file"] {
        font-size: 0.78rem;
        padding: 6px;
      }
      .side-thumb-wrap {
        position: relative;
        border-radius: 8px;
        overflow: hidden;
        aspect-ratio: 1 / 1;
        background: #0f172a;
      }
      .side-thumb-wrap img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    `;
    document.head.appendChild(style);
  }

  function t(key) {
    return LANG[state.language]?.[key] || LANG.en[key] || key;
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function safeUrl(value) {
    try {
      const url = new URL(value, location.origin);
      if (['http:', 'https:', 'blob:', 'data:'].includes(url.protocol)) return url.href;
    } catch (_) {}
    return getCfg().DEFAULT_IMG;
  }

  function categoryLabel(category) {
    const key = CATEGORY_IDS[category];
    return key ? t(key) : escapeHtml(category || '');
  }

  function getImages(item) {
    let images = [];
    if (Array.isArray(item.image_urls)) {
      images = item.image_urls;
    } else if (typeof item.image_urls === 'string') {
      try {
        const parsed = JSON.parse(item.image_urls);
        if (Array.isArray(parsed)) images = parsed;
      } catch (_) {
        images = item.image_urls.split(',').map(x => x.trim());
      }
    }
    if (item.image_url && !images.includes(item.image_url)) {
      images.unshift(item.image_url);
    }
    return [...new Set(images.filter(Boolean))];
  }

  function priceLabel(item) {
    if (item.is_negotiable && !item.price) return t('negotiableTag');
    if (item.price === null || item.price === undefined || item.price === '') {
      return t('negotiableTag');
    }
    const price = Number(item.price);
    if (!Number.isFinite(price)) return escapeHtml(item.price);
    return `${price.toLocaleString()} ${escapeHtml(item.currency || 'USD')}`;
  }

  function whatsappUrl(phone, title) {
    const number = String(phone || getCfg().ADMIN_PHONE || '').replace(/\D/g, '');
    if (!number) return '#';
    const messages = {
      en: `Hello, I am interested in: ${title}`,
      so: `Salaan, waxaan xiisaynayaa: ${title}`,
      ar: `مرحباً، أنا مهتم بهذا الإعلان: ${title}`
    };
    return `https://wa.me/${number}?text=${encodeURIComponent(messages[state.language] || messages.en)}`;
  }

  function buildCarton4DHtml(images, altText, containerId) {
    const list = images.length ? images : [getCfg().DEFAULT_IMG];
    const faces = Array.from({ length: 4 }, (_, idx) => safeUrl(list[idx % list.length]));
    const names = ANGLE_NAMES[state.language] || ANGLE_NAMES.en;

    return `
      <div class="carton-4d-wrap" id="${escapeHtml(containerId)}" data-carton-step="0">
        <span class="carton-4d-quarter" data-carton-label>1/4 • ${escapeHtml(names[0])}</span>
        <div class="carton-4d-cube" data-carton-cube>
          ${faces.map((src, idx) => `
            <div class="carton-4d-face" data-face="${idx}">
              <img class="crisp-4d-img" src="${src}" alt="${escapeHtml(altText)} - ${escapeHtml(names[idx])}" loading="lazy" decoding="async">
            </div>
          `).join('')}
        </div>
        <div class="carton-4d-controls">
          <button type="button" class="carton-4d-btn" data-carton-prev>◀</button>
          <div class="carton-4d-dots">
            ${faces.map((_, idx) => `<button type="button" class="carton-4d-dot ${idx === 0 ? 'active' : ''}" data-carton-dot="${idx}" aria-label="${escapeHtml(names[idx])}"></button>`).join('')}
          </div>
          <button type="button" class="carton-4d-btn" data-carton-next>▶</button>
        </div>
      </div>
    `;
  }

  function bindCarton4D(root = document) {
    $$('.carton-4d-wrap', root).forEach(wrap => {
      if (wrap.dataset.cartonBound === '1') return;
      wrap.dataset.cartonBound = '1';

      const cube = $('[data-carton-cube]', wrap);
      const faces = $$('.carton-4d-face', wrap);
      const label = $('[data-carton-label]', wrap);
      const dots = $$('[data-carton-dot]', wrap);
      const prevBtn = $('[data-carton-prev]', wrap);
      const nextBtn = $('[data-carton-next]', wrap);
      const names = ANGLE_NAMES[state.language] || ANGLE_NAMES.en;

      let step = Number(wrap.dataset.cartonStep || 0);

      function layoutFaces() {
        const width = wrap.clientWidth || 260;
        const half = Math.max(80, Math.round(width / 2));
        faces.forEach((face, idx) => {
          face.style.transform = `rotateY(${idx * 90}deg) translateZ(${half}px)`;
        });
      }

      function applyStep(nextStep) {
        step = nextStep;
        wrap.dataset.cartonStep = String(step);
        if (cube) {
          cube.style.transform = `rotateY(${-step * 90}deg)`;
        }
        const normalized = ((step % 4) + 4) % 4;
        if (label) {
          label.textContent = `${normalized + 1}/4 • ${names[normalized]}`;
        }
        dots.forEach((dot, idx) => {
          dot.classList.toggle('active', idx === normalized);
        });
      }

      layoutFaces();
      applyStep(step);

      prevBtn?.addEventListener('click', ev => {
        ev.stopPropagation();
        layoutFaces();
        applyStep(step - 1);
      });

      nextBtn?.addEventListener('click', ev => {
        ev.stopPropagation();
        layoutFaces();
        applyStep(step + 1);
      });

      dots.forEach((dot, idx) => {
        dot.addEventListener('click', ev => {
          ev.stopPropagation();
          layoutFaces();
          applyStep(idx);
        });
      });

      let startX = null;
      wrap.addEventListener('pointerdown', ev => {
        startX = ev.clientX;
      });
      wrap.addEventListener('pointerup', ev => {
        if (startX === null) return;
        const delta = ev.clientX - startX;
        startX = null;
        if (Math.abs(delta) > 25) {
          ev.stopPropagation();
          layoutFaces();
          applyStep(delta < 0 ? step + 1 : step - 1);
        }
      });
    });
  }

  function renderFloatingHeroShowcase(approvedItems) {
    const grid = $('#listingsGrid');
    if (!grid) return;

    let stage = $('#heroFloatStage');
    if (!stage) {
      stage = document.createElement('section');
      stage.id = 'heroFloatStage';
      stage.className = 'hero-float-stage';
      grid.insertAdjacentElement('beforebegin', stage);
    }

    const featured = (approvedItems || []).slice(0, 4);
    if (!featured.length) {
      stage.classList.add('hidden');
      return;
    }

    stage.classList.remove('hidden');
    stage.innerHTML = `
      <div class="hero-float-header">
        <div>
          <span class="hero-float-badge">✨ ${escapeHtml(t('heroTitle'))}</span>
          <span style="margin: 0 8px; color: var(--text-muted); font-size: 0.85rem;">${escapeHtml(t('heroSub'))}</span>
        </div>
      </div>
      <div class="hero-float-track">
        ${featured.map(item => {
          const imgs = getImages(item);
          const imgSrc = safeUrl(imgs[0]);
          const id = encodeURIComponent(String(item.id));
          return `
            <div class="hero-float-card" onclick="openListingDetails('${id}')">
              <img src="${imgSrc}" alt="${escapeHtml(item.title || '')}" loading="lazy" decoding="async">
              <div class="hero-float-caption">
                <span>${escapeHtml(item.title || '')}</span>
                <span>${priceLabel(item)}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function translateStaticPage() {
    const html = document.documentElement;
    html.lang = state.language;
    html.dir = state.language === 'ar' ? 'rtl' : 'ltr';

    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };
    const setPlaceholder = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.placeholder = value;
    };

    setText('pageTitle', t('pageTitle'));
    setText('logoText', t('logoText'));
    setPlaceholder('searchInput', t('search'));
    setText('btnAddListing', `➕ ${t('add')}`);
    setText('modalAddSub', t('addSub'));
    setText('catAll', `🏠 ${t('all')}`);
    setText('catElec', `📱 ${t('electronics')}`);
    setText('catCars', `🚗 ${t('cars')}`);
    setText('catLivestock', `🐑 ${t('livestock')}`);
    setText('catRealEstate', `🏢 ${t('realEstate')}`);
    setText('catServices', `🛠️ ${t('services')}`);
    setText('optElec', `📱 ${t('electronics')}`);
    setText('optCars', `🚗 ${t('cars')}`);
    setText('optLivestock', `🐑 ${t('livestock')}`);
    setText('optRealEstate', `🏢 ${t('realEstate')}`);
    setText('optServices', `🛠️ ${t('services')}`);
    setText('optUsd', t('usd'));
    setText('optSos', t('sos'));
    setText('optEtb', t('etb'));
    setText('sortNewest', `🕒 ${t('newest')}`);
    setText('sortPriceAsc', `💰 ${t('low')}`);
    setText('sortPriceDesc', `💎 ${t('high')}`);
    setText('viewingStoreLabel', `🏪 ${t('viewing')}`);
    setText('btnShareStore', `🔗 ${t('share')}`);
    setText('btnBackAll', `✕ ${t('showAll')}`);
    setText('adminBannerText', `🛡️ ${t('adminBanner')}`);
    setText('btnLogout', t('logout'));
    setText('adminPinTitle', `🔒 ${t('adminPinTitle')}`);
    setText('adminPinSubtitle', t('adminPinSub'));
    setText('lblAdminPass', `🔑 ${t('adminPassLabel')}`);
    setText('btnVerifyAdmin', `🔓 ${t('adminUnlockBtn')}`);
    setText('paymentNoticeText', t('paymentNotice'));
    setText('lblPaymentNumber', t('paymentNumberLabel'));
    setText('lblPaymentName', t('paymentNameLabel'));
    setText('lblDuration', `⏳ ${t('durationLabel')} *`);
    setText('optWeek', t('weekOption'));
    setText('optMonth', t('monthOption'));
    setText('lblInvoice', `🧾 ${t('invoiceLabel')} *`);
    setText('modalAddTitle', `➕ ${t('add')}`);
    setText('lblImage', `📸 ${t('image')}`);
    setText('lblStoreName', `🏪 ${t('store')} *`);
    setText('lblTitle', `🏷️ ${t('title')} *`);
    setText('lblCategory', `📂 ${t('category')} *`);
    setText('lblLocation', `📍 ${t('location')} *`);
    setText('lblPrice', `💰 ${t('price')} *`);
    setText('lblCurrency', `💵 ${t('currency')}`);
    setText('lblNegotiable', t('negotiable'));
    setText('lblPhone', `📞 ${t('phone')} *`);
    setText('lblDesc', `📝 ${t('description')} *`);
    setText('lblPin', `🔑 ${t('pin')} *`);
    setText('submitBtn', `🚀 ${t('publish')}`);
    setText('footerTitle', t('footerTitle'));
    setText('footerDesc', t('footer'));
    setText('footerAdminSupport', `📞 ${t('support')}`);

    const filterMap = {
      all: t('adminFilterAll'),
      pending: t('adminFilterPending'),
      approved: t('adminFilterApproved'),
      hidden: t('adminFilterHidden'),
      sold: t('adminFilterSold')
    };
    setText('adminFilterStatus', filterMap[state.adminFilterMode] || t('adminFilterAll'));

    const adminWa = $('#adminWhatsAppLink');
    const cfg = getCfg();
    if (adminWa && cfg.ADMIN_PHONE) {
      adminWa.href = `https://wa.me/${String(cfg.ADMIN_PHONE).replace(/\D/g, '')}`;
    }

    const langSelect = $('#langSelect');
    if (langSelect) langSelect.value = state.language;

    renderFourSidesInputs();
    updateFeePreview();
  }

  window.changeLanguage = function(language) {
    if (!LANG[language]) return;
    state.language = language;
    try { localStorage.setItem('iskaiibi_language', language); } catch (_) {}
    translateStaticPage();
    renderListings();
    renderImagePreviews();
  };

  async function loadAndDisplayListings(searchTerm = '', category = '') {
    const grid = $('#listingsGrid');
    if (!grid) return;

    state.search = searchTerm;
    if (category !== undefined) state.category = category;

    grid.innerHTML = `<div class="loading-message">${t('loading')}</div>`;

    try {
      if (state.adminActive && typeof db.getAllListingsAdmin === 'function') {
        state.listings = await db.getAllListingsAdmin();
      } else {
        state.listings = await db.getListings();
      }
      renderListings();
    } catch (error) {
      console.error('Could not load listings:', error);
      grid.innerHTML = `<p class="error-message">${t('error')} (${escapeHtml(error?.message || '')})</p>`;
    }
  }

  function buildAdminControlsHtml(item) {
    if (!state.adminActive) return '';
    const id = encodeURIComponent(String(item.id));
    const isApproved = Boolean(item.is_approved);
    const isHidden = Boolean(item.is_hidden);
    const isSold = Boolean(item.is_sold);

    return `
      <div class="admin-control-bar" onclick="event.stopPropagation()">
        ${!isApproved ? `
          <button type="button" class="admin-action-btn admin-btn-approve" onclick="adminApproveListing('${id}')">
            ✅ ${escapeHtml(t('approveBtn'))}
          </button>
        ` : ''}
        <button type="button" class="admin-action-btn admin-btn-hide" onclick="adminToggleHideListing('${id}')">
          ${isHidden ? `👁️ ${escapeHtml(t('unhideBtn'))}` : `🙈 ${escapeHtml(t('hideBtn'))}`}
        </button>
        <button type="button" class="admin-action-btn admin-btn-sold" onclick="adminToggleSoldListing('${id}')">
          ${isSold ? `🔄 ${escapeHtml(t('unsoldBtn'))}` : `🏷️ ${escapeHtml(t('soldBtn'))}`}
        </button>
        <button type="button" class="admin-action-btn admin-btn-delete" onclick="adminDeleteListing('${id}')">
          🗑️ ${escapeHtml(t('deleteBtn'))}
        </button>
      </div>
    `;
  }

  function buildStatusBadgeHtml(item) {
    if (!state.adminActive) return '';
    if (item.is_sold || item.status === 'sold') {
      return `<span class="status-pill-badge status-sold">🏷️ ${escapeHtml(t('soldTag'))}</span>`;
    }
    if (item.is_hidden || item.status === 'hidden') {
      return `<span class="status-pill-badge status-hidden">🙈 ${escapeHtml(t('hiddenTag'))}</span>`;
    }
    if (!item.is_approved || item.status === 'pending') {
      return `<span class="status-pill-badge status-pending">⏳ ${escapeHtml(t('pendingTag'))}</span>`;
    }
    return '';
  }

  function renderListings() {
    const grid = $('#listingsGrid');
    if (!grid) return;

    const approvedOnly = state.listings.filter(item => item.is_approved !== false && !item.is_hidden);
    renderFloatingHeroShowcase(state.adminActive ? state.listings : approvedOnly);

    let items = [...state.listings];

    if (!state.adminActive) {
      items = items.filter(item => item.is_approved !== false && !item.is_hidden);
    } else if (state.adminFilterMode === 'pending') {
      items = items.filter(item => !item.is_approved);
    } else if (state.adminFilterMode === 'hidden') {
      items = items.filter(item => Boolean(item.is_hidden));
    } else if (state.adminFilterMode === 'sold') {
      items = items.filter(item => Boolean(item.is_sold));
    }

    const query = state.search.trim().toLowerCase();

    if (query) {
      items = items.filter(item => [
        item.title,
        item.description,
        item.location,
        item.store_name,
        item.category
      ].join(' ').toLowerCase().includes(query));
    }

    if (state.category && state.category !== 'الكل') {
      items = items.filter(item => item.category === state.category);
    }

    if (state.sort === 'price_asc') {
      items.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    } else if (state.sort === 'price_desc') {
      items.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    } else {
      items.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    }

    if (!items.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>${state.listings.length ? t('noResults') : t('empty')}</p>
          <button class="btn-primary" onclick="openAddModal()">${t('add')}</button>
        </div>`;
      return;
    }

    grid.innerHTML = items.map((item, idx) => {
      const images = getImages(item);
      const title = escapeHtml(item.title || '');
      const id = encodeURIComponent(String(item.id));
      const phone = whatsappUrl(item.phone || item.whatsapp, item.title || '');
      const cartonHtml = buildCarton4DHtml(images, item.title || '', `cardCarton-${idx}-${item.id}`);

      return `
        <article class="card card-3d-wrapper" data-id="${escapeHtml(item.id)}" data-listing-id="${escapeHtml(item.id)}">
          <div class="card-img-wrap" onclick="openListingDetails('${id}')">
            ${cartonHtml}
            <span class="badge-cat">${categoryLabel(item.category)}</span>
            ${buildStatusBadgeHtml(item)}
            ${images.length > 1 ? `<span class="image-count">📷 ${images.length}</span>` : ''}
          </div>
          <div class="card-body card-3d">
            <h3 class="card-title">${title}</h3>
            <div class="card-meta">
              <span>📍 ${escapeHtml(item.location || '')}</span>
              <span>🏪 ${escapeHtml(item.store_name || '')}</span>
            </div>
            <div class="price-row">
              <strong class="price">${priceLabel(item)}</strong>
            </div>
            ${buildAdminControlsHtml(item)}
            <div class="card-actions">
              <button class="btn-secondary" onclick="openListingDetails('${id}')">${t('details')}</button>
              <a class="btn-whatsapp" href="${phone}" target="_blank" rel="noopener noreferrer">${t('contact')}</a>
            </div>
          </div>
        </article>`;
    }).join('');

    bindCarton4D(grid);
  }

  window.adminApproveListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    try {
      await db.updateListing(id, { is_approved: true, is_hidden: false, status: 'approved' });
      await loadAndDisplayListings(state.search, state.category);
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  window.adminToggleHideListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const item = state.listings.find(x => String(x.id) === id);
    const nextHidden = !Boolean(item?.is_hidden);
    try {
      await db.updateListing(id, {
        is_hidden: nextHidden,
        status: nextHidden ? 'hidden' : (item?.is_sold ? 'sold' : 'approved')
      });
      await loadAndDisplayListings(state.search, state.category);
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  window.adminToggleSoldListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    const item = state.listings.find(x => String(x.id) === id);
    const nextSold = !Boolean(item?.is_sold);
    try {
      await db.updateListing(id, {
        is_sold: nextSold,
        status: nextSold ? 'sold' : 'approved'
      });
      await loadAndDisplayListings(state.search, state.category);
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  window.adminDeleteListing = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    if (!confirm(t('confirmDelete'))) return;
    try {
      await db.deleteListing(id);
      await loadAndDisplayListings(state.search, state.category);
    } catch (err) {
      alert(`${t('error')} (${err?.message || ''})`);
    }
  };

  function initAdminLock() {
    const lockBtn = $('#adminToggleBtn');
    const pinModal = $('#adminPinModal');
    const pinForm = $('#adminPinForm');
    const pinInput = $('#adminPasswordInput');
    const filterBtn = $('#adminFilterStatus');

    lockBtn?.addEventListener('click', () => {
      if (state.adminActive) {
        const banner = $('#adminBanner');
        banner?.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (pinModal) {
        pinModal.classList.remove('hidden');
        pinModal.style.display = 'flex';
        pinInput?.focus();
      }
    });

    pinForm?.addEventListener('submit', async ev => {
      ev.preventDefault();
      const password = pinInput?.value || '';
      if (!password) return;

      try {
        const res = await fetch('/api/verify-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (!data?.valid) {
          alert(t('adminInvalid'));
          return;
        }

        state.adminActive = true;
        window.closeAdminPinModal();
        if (pinInput) pinInput.value = '';

        const banner = $('#adminBanner');
        if (banner) {
          banner.classList.remove('hidden');
          banner.style.display = 'flex';
        }
        await loadAndDisplayListings(state.search, state.category);
      } catch (err) {
        alert(`${t('error')} (${err?.message || ''})`);
      }
    });

    filterBtn?.addEventListener('click', () => {
      const modes = ['all', 'pending', 'approved', 'hidden', 'sold'];
      const nextIdx = (modes.indexOf(state.adminFilterMode) + 1) % modes.length;
      state.adminFilterMode = modes[nextIdx];
      translateStaticPage();
      renderListings();
    });
  }

  window.closeAdminPinModal = function() {
    const modal = $('#adminPinModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  window.logoutAdmin = async function() {
    state.adminActive = false;
    state.adminFilterMode = 'all';
    const banner = $('#adminBanner');
    if (banner) {
      banner.style.display = 'none';
      banner.classList.add('hidden');
    }
    await loadAndDisplayListings(state.search, state.category);
  };

  window.openListingDetails = async function(encodedId) {
    const id = decodeURIComponent(String(encodedId));
    let item = state.listings.find(x => String(x.id) === id);

    if (!item && typeof db?.getListingById === 'function') {
      try {
        item = await db.getListingById(id);
      } catch (_) {}
    }
    if (!item) return;

    const modal = $('#detailModal');
    const body = $('#modalBody');
    if (!modal || !body) return;

    try {
      if (window.supabaseClient && typeof window.supabaseClient.rpc === 'function') {
        await window.supabaseClient.rpc('increment_listing_view', { listing_id: id });
      }
    } catch (_) {}

    const images = getImages(item);
    const cartonHtml = buildCarton4DHtml(images, item.title || '', `modalCarton-${item.id}`);

    body.innerHTML = `
      <h2>${escapeHtml(item.title || '')}</h2>
      <div class="modal-4d-stage">
        ${cartonHtml}
      </div>
      ${buildAdminControlsHtml(item)}
      <p><strong>${t('price')}:</strong> ${priceLabel(item)}</p>
      <p><strong>${t('location')}:</strong> ${escapeHtml(item.location || '')}</p>
      <p><strong>${t('category')}:</strong> ${categoryLabel(item.category)}</p>
      <p><strong>${t('store')}:</strong> ${escapeHtml(item.store_name || '')}</p>
      <p><strong>${t('description')}:</strong></p>
      <p>${escapeHtml(item.description || '')}</p>
      <div style="margin-top: 16px;">
        <a class="btn-whatsapp btn-block"
           href="${whatsappUrl(item.phone || item.whatsapp, item.title || '')}"
           target="_blank" rel="noopener noreferrer">
          ${t('contact')}
        </a>
      </div>`;

    bindCarton4D(body);
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  };

  window.openListingModal = window.openListingDetails;

  function initSearchAndFilters() {
    const search = $('#searchInput');
    const sort = $('#sortFilter');

    if (search) {
      search.addEventListener('input', event => {
        state.search = event.target.value || '';
        renderListings();
      });
    }

    if (sort) {
      sort.addEventListener('change', event => {
        state.sort = event.target.value || 'newest';
        renderListings();
      });
    }

    const categoryButtons = $$('#categoryPills [data-cat]');
    categoryButtons.forEach(button => {
      button.addEventListener('click', () => {
        state.category = button.dataset.cat === 'الكل' ? '' : button.dataset.cat;
        categoryButtons.forEach(item => item.classList.remove('active'));
        button.classList.add('active');
        renderListings();
      });
    });
  }

  /* رفع الصور بأربعة جوانب مستقلة (4 اختيارات منفصلة) */
  function renderFourSidesInputs() {
    const mainInput = $('#imageFile');
    if (!mainInput) return;

    mainInput.classList.add('hidden');
    mainInput.required = false;

    let grid = $('#fourSidesPickerGrid');
    if (!grid) {
      grid = document.createElement('div');
      grid.id = 'fourSidesPickerGrid';
      grid.className = 'four-sides-grid';
      mainInput.insertAdjacentElement('afterend', grid);
    }

    const sideLabels = [t('side1'), t('side2'), t('side3'), t('side4')];

    grid.innerHTML = sideLabels.map((label, idx) => {
      const previewUrl = state.anglePreviewUrls[idx];
      return `
        <div class="side-picker-box">
          <label for="sideInput${idx}">${escapeHtml(label)} *</label>
          <input
            type="file"
            id="sideInput${idx}"
            data-side-idx="${idx}"
            accept="image/*"
          />
          ${previewUrl ? `
            <div class="side-thumb-wrap">
              <img src="${previewUrl}" alt="${escapeHtml(label)}">
            </div>
            <button type="button" class="remove-image-btn" data-clear-side="${idx}">
              ✕ ${escapeHtml(t('remove'))}
            </button>
          ` : ''}
        </div>
      `;
    }).join('');

    $$('[data-side-idx]', grid).forEach(input => {
      input.addEventListener('change', () => {
        const idx = Number(input.dataset.sideIdx);
        const file = input.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
          alert(t('invalidImage'));
          input.value = '';
          return;
        }

        if (state.anglePreviewUrls[idx]) {
          try { URL.revokeObjectURL(state.anglePreviewUrls[idx]); } catch (_) {}
        }

        state.angleFiles[idx] = file;
        state.anglePreviewUrls[idx] = URL.createObjectURL(file);
        state.selectedImages = state.angleFiles.filter(Boolean);
        renderFourSidesInputs();
        renderImagePreviews();
      });
    });

    $$('[data-clear-side]', grid).forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.clearSide);
        if (state.anglePreviewUrls[idx]) {
          try { URL.revokeObjectURL(state.anglePreviewUrls[idx]); } catch (_) {}
        }
        state.angleFiles[idx] = null;
        state.anglePreviewUrls[idx] = '';
        state.selectedImages = state.angleFiles.filter(Boolean);
        renderFourSidesInputs();
        renderImagePreviews();
      });
    });
  }

  function revokePreviewUrls() {
    state.previewBlobUrls.forEach(url => {
      try { URL.revokeObjectURL(url); } catch (_) {}
    });
    state.previewBlobUrls = [];
  }

  function initMultipleImagePicker() {
    renderFourSidesInputs();
  }

  function initInvoicePicker() {
    const invoiceInput = $('#invoiceFile');
    const invoicePreview = $('#invoicePreview');
    if (!invoiceInput) return;

    invoiceInput.addEventListener('change', () => {
      const file = invoiceInput.files?.[0];
      if (state.invoicePreviewUrl) {
        try { URL.revokeObjectURL(state.invoicePreviewUrl); } catch (_) {}
        state.invoicePreviewUrl = '';
      }
      if (!file) {
        state.selectedInvoice = null;
        if (invoicePreview) {
          invoicePreview.innerHTML = '';
          invoicePreview.classList.add('hidden');
        }
        return;
      }
      if (!file.type.startsWith('image/')) {
        alert(t('invalidImage'));
        invoiceInput.value = '';
        return;
      }
      state.selectedInvoice = file;
      state.invoicePreviewUrl = URL.createObjectURL(file);
      if (invoicePreview) {
        invoicePreview.classList.remove('hidden');
        invoicePreview.innerHTML = `<img src="${state.invoicePreviewUrl}" alt="Invoice Preview">`;
      }
    });
  }

  function updateFeePreview() {
    const select = $('#listingDuration');
    const hint = $('#feePreviewText');
    if (!select || !hint) return;
    const isMonth = select.value === 'month';
    hint.textContent = isMonth ? t('feeMonthText') : t('feeWeekText');
  }

  function renderImagePreviews() {
    const preview = $('#imagePreview');
    if (!preview) return;

    revokePreviewUrls();

    const activeFiles = state.angleFiles.filter(Boolean);
    if (!activeFiles.length) {
      preview.innerHTML = '';
      preview.classList.add('hidden');
      return;
    }

    const blobUrls = activeFiles.map(file => {
      const url = URL.createObjectURL(file);
      state.previewBlobUrls.push(url);
      return url;
    });

    preview.classList.remove('hidden');
    preview.innerHTML = `
      <p class="preview-heading">${t('selected')} (${activeFiles.length}/4)</p>
      ${buildCarton4DHtml(blobUrls, 'Preview', 'uploadCartonPreview')}
    `;

    bindCarton4D(preview);
  }

  function showPostUploadNotice(durationLabel, feeAmount) {
    const modal = $('#postUploadModal');
    const body = $('#postUploadBody');
    const cfg = getCfg();
    if (!modal || !body) {
      alert(
        `${t('postUploadBody')} (${durationLabel}: $${feeAmount})\n` +
        `${t('postUpload5Min')}\n` +
        `${t('postUploadWelcome')}\n` +
        `${t('paymentNumberLabel')} ${cfg.PAYMENT_NUMBER} | ${t('paymentNameLabel')} ${cfg.PAYMENT_NAME}`
      );
      return;
    }

    body.innerHTML = `
      <div class="post-upload-card">
        <h3>✅ ${escapeHtml(t('postUploadTitle'))}</h3>
        <p>
          <strong>${escapeHtml(t('postUploadBody'))}</strong> (${escapeHtml(durationLabel)} — $${escapeHtml(feeAmount)})
        </p>
        <div class="post-upload-urgent">
          ⏳ ${escapeHtml(t('postUpload5Min'))}
        </div>
        <div class="post-upload-welcome">
          ${escapeHtml(t('postUploadWelcome'))}
        </div>
        <div class="payment-account-card">
          <div><strong>${escapeHtml(t('paymentNumberLabel'))}</strong> <span dir="ltr">${escapeHtml(cfg.PAYMENT_NUMBER)}</span></div>
          <div><strong>${escapeHtml(t('paymentNameLabel'))}</strong> <span dir="ltr">${escapeHtml(cfg.PAYMENT_NAME)}</span></div>
        </div>
        <button type="button" class="btn-primary btn-block" onclick="closePostUploadModal()">${escapeHtml(t('okBtn'))}</button>
      </div>
    `;
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }

  window.closePostUploadModal = function() {
    const modal = $('#postUploadModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  window.handlePublishSubmit = async function(event) {
    event.preventDefault();
    const form = $('#addListingForm');
    const submit = $('#submitBtn');
    if (state.loading) return;

    const fourSideFiles = state.angleFiles.filter(Boolean);
    if (fourSideFiles.length < 4) {
      alert(t('imageRequired'));
      const firstEmptyIdx = state.angleFiles.findIndex(f => !f);
      const targetInput = $(`#sideInput${firstEmptyIdx >= 0 ? firstEmptyIdx : 0}`);
      targetInput?.click();
      return;
    }

    if (!state.selectedInvoice) {
      alert(t('invoiceRequired'));
      const invInput = $('#invoiceFile');
      invInput?.click();
      return;
    }

    state.loading = true;
    if (submit) {
      submit.disabled = true;
      submit.textContent = t('publishing');
    }

    try {
      const imageUrls = [];
      for (const file of fourSideFiles) {
        const url = await db.uploadImage(file);
        if (url) imageUrls.push(url);
      }
      if (!imageUrls.length) throw new Error('Image upload failed');

      const invoiceUrl = await db.uploadImage(state.selectedInvoice);

      const val = id => {
        const el = document.getElementById(id);
        return el ? el.value.trim() : '';
      };

      const durationType = val('listingDuration') || 'week';
      const isMonth = durationType === 'month';
      const feeAmount = isMonth ? 5 : 3;
      const durationLabel = isMonth
        ? (state.language === 'ar' ? 'شهر' : state.language === 'so' ? 'Bil' : '1 Month')
        : (state.language === 'ar' ? 'أسبوع' : state.language === 'so' ? 'Usbuuc' : '1 Week');
      const expiresAt = new Date(
        Date.now() + (isMonth ? 30 : 7) * 24 * 60 * 60 * 1000
      ).toISOString();

      const priceValue = val('price');
      const listingData = {
        title: val('title'),
        store_name: val('storeName'),
        category: val('category'),
        location: val('location'),
        price: priceValue === '' ? null : Number(priceValue),
        currency: val('currency') || 'USD',
        is_negotiable: Boolean($('#isNegotiable')?.checked),
        phone: val('phone'),
        description: val('description'),
        pin_code: val('pinCode'),
        image_url: imageUrls[0],
        image_urls: imageUrls,
        duration_type: durationType,
        fee_amount: feeAmount,
        invoice_url: invoiceUrl,
        expires_at: expiresAt,
        status: 'pending',
        is_approved: false,
        is_hidden: false,
        is_sold: false
      };

      await db.createListing(listingData);

      if (form) form.reset();
      state.anglePreviewUrls.forEach(url => {
        if (url) {
          try { URL.revokeObjectURL(url); } catch (_) {}
        }
      });
      state.angleFiles = [null, null, null, null];
      state.anglePreviewUrls = ['', '', '', ''];
      state.selectedImages = [];
      state.selectedInvoice = null;
      if (state.invoicePreviewUrl) {
        try { URL.revokeObjectURL(state.invoicePreviewUrl); } catch (_) {}
        state.invoicePreviewUrl = '';
      }
      $('#invoicePreview')?.classList.add('hidden');
      renderFourSidesInputs();
      renderImagePreviews();
      updateFeePreview();
      closeAddModal();

      showPostUploadNotice(durationLabel, feeAmount);

      if (document.body.dataset.page === 'add-listing') {
        setTimeout(() => { location.href = 'index.html'; }, 3500);
        return;
      }

      await loadAndDisplayListings(state.search, state.category);
    } catch (error) {
      console.error('Listing submission failed:', error);
      const msg = String(error?.message || '').toLowerCase();
      alert(
        msg.includes('image') || msg.includes('bucket') || msg.includes('storage')
          ? `${t('imageError')} (${error.message})`
          : `${t('error')} (${error?.message || ''})`
      );
    } finally {
      state.loading = false;
      if (submit) {
        submit.disabled = false;
        submit.textContent = `🚀 ${t('publish')}`;
      }
    }
  };

  window.openAddModal = function() {
    const modal = $('#addModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.style.display = 'flex';
      renderFourSidesInputs();
      updateFeePreview();
    } else {
      location.href = 'add-listing.html';
    }
  };

  window.closeAddModal = function() {
    const modal = $('#addModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  window.closeModal = function() {
    const modal = $('#detailModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  window.closeStoreModal = function() {
    const modal = $('#storeModal');
    if (modal) {
      modal.style.display = 'none';
      modal.classList.add('hidden');
    }
  };

  function initTheme() {
    const toggle = $('#themeToggle');
    try {
      if (localStorage.getItem('iskaiibi_theme') === 'dark') {
        document.body.classList.add('dark');
      }
    } catch (_) {}

    if (toggle) {
      toggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
      toggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        const dark = document.body.classList.contains('dark');
        toggle.textContent = dark ? '☀️' : '🌙';
        try { localStorage.setItem('iskaiibi_theme', dark ? 'dark' : 'light'); } catch (_) {}
      });
    }
  }

  window.shareCurrentStore = function() {
    const url = location.href;
    if (navigator.share) {
      navigator.share({ title: document.title, url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => alert('Link copied')).catch(() => {});
    }
  };

  window.exitStoreFilter = function() {
    state.category = '';
    state.search = '';
    const search = $('#searchInput');
    if (search) search.value = '';
    $$('#categoryPills .pill').forEach(button => {
      button.classList.toggle('active', button.dataset.cat === 'الكل');
    });
    loadAndDisplayListings('', '');
  };

  document.addEventListener('DOMContentLoaded', async () => {
    injectCartonStyles();

    try {
      const saved = localStorage.getItem('iskaiibi_language');
      state.language = LANG[saved] ? saved : 'en';
    } catch (_) {
      state.language = 'en';
    }

    translateStaticPage();
    initTheme();
    initAdminLock();
    initSearchAndFilters();
    initMultipleImagePicker();
    initInvoicePicker();
    $('#listingDuration')?.addEventListener('change', updateFeePreview);

    if ($('#listingsGrid')) {
      await loadAndDisplayListings();
    }

    const params = new URLSearchParams(window.location.search);
    const targetId = params.get('id');
    if (targetId) {
      await window.openListingDetails(encodeURIComponent(targetId));
    }
  });
})();
