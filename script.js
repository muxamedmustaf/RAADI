// إعدادات اتصال Supabase السحابي للمشروع
const SUPABASE_URL = "https://lkrvrvxegtogewhxjlzv.supabase.co";[span_1](start_span)[span_1](end_span)
const SUPABASE_KEY = "sb_publishable_uIE_onET4cxGVd8f2TZIOA_7trbzdf4";[span_2](start_span)[span_2](end_span)
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);[span_3](start_span)[span_3](end_span)

const SECRET_KEY = "raadi2026"; // مفتاح حماية رابط القبول السريع عبر واتساب

document.addEventListener('DOMContentLoaded', async () => {
    const addListingForm = document.getElementById('addListingForm');
    const imageInput = document.getElementById('listingImages');
    const previewContainer = document.getElementById('imagePreviewContainer');
    
    let uploadedImagesBase64 = [];

    // 1. معالجة رابط القبول السريع عبر واتساب (يعمل من أي هاتف للمشرف)
    const urlParams = new URLSearchParams(window.location.search);
    const approveId = urlParams.get('approve_id');
    const adminSecret = urlParams.get('key');

    if (approveId && adminSecret === SECRET_KEY) {
        const { error } = await supabaseClient
            .from('listings')
            .update({ status: 'approved', paid: true })
            .eq('id', approveId);

        if (!error) {
            alert('✅ تم قبول الإعلان وتأكيد الدفع بنجاح! الإعلان منشور الآن لجميع الزوار.');
        } else {
            alert('❌ حدث خطأ أثناء تفعيل الإعلان: ' + error.message);
        }
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    // 2. معالجة وضغط الصور المتعددة لرفعها بسلاسة للسحابة
    if (imageInput) {
        imageInput.addEventListener('change', (e) => {
            const files = e.target.files;
            uploadedImagesBase64 = [];
            previewContainer.innerHTML = '';

            if (files.length > 0) {
                Array.from(files).forEach(file => {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        const imgObj = new Image();
                        imgObj.onload = () => {
                            const canvas = document.createElement('canvas');
                            const MAX_WIDTH = 800;
                            const scale = MAX_WIDTH / imgObj.width;
                            canvas.width = imgObj.width > MAX_WIDTH ? MAX_WIDTH : imgObj.width;
                            canvas.height = imgObj.width > MAX_WIDTH ? imgObj.height * scale : imgObj.height;

                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(imgObj, 0, 0, canvas.width, canvas.height);
                            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
                            
                            uploadedImagesBase64.push(compressedBase64);

                            const previewImg = document.createElement('img');
                            previewImg.src = compressedBase64;
                            previewImg.style.cssText = 'width: 80px; height: 80px; object-fit: cover; border-radius: 4px; border: 1px solid #ccc;';
                            previewContainer.appendChild(previewImg);
                        };
                        imgObj.src = event.target.result;
                    };
                    reader.readAsDataURL(file);
                });
            }
        });
    }

    // 3. إرسال الإعلان للسحابة وتوجيه المستخدم لواتساب الإدارة مع رابط القبول
    if (addListingForm) {
        addListingForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const submitBtn = addListingForm.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.textContent = 'جاري رفع الإعلان...';
            
            const title = document.getElementById('title').value;
            const category = document.getElementById('category').value;
            const price = document.getElementById('price').value;
            const city = document.getElementById('city') ? document.getElementById('city').value.trim() : '';
            const village = document.getElementById('village') ? document.getElementById('village').value.trim() : '';
            const description = document.getElementById('description').value;
            const sellerWhatsapp = document.getElementById('sellerWhatsapp').value;

            const listingId = Date.now();

            const { error } = await supabaseClient
                .from('listings')
                .insert([{
                    id: listingId,
                    title,
                    category,
                    price,
                    city,
                    village,
                    location: `${village} - ${city}`,
                    description,
                    images: uploadedImagesBase64,
                    seller_whatsapp: sellerWhatsapp,
                    status: 'pending',
                    paid: false
                }]);

            if (error) {
                alert('حدث خطأ أثناء حفظ الإعلان: ' + error.message);
                submitBtn.disabled = false;
                submitBtn.textContent = 'نشر الإعلان الآن';
                return;
            }

            const adminPhone = "252907941910";
            const siteBaseUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '/index.html');
            const approveUrl = `${siteBaseUrl}?approve_id=${listingId}&key=${SECRET_KEY}`;

            const message = `السلام عليكم إدارة منصة راضي، طلب نشر إعلان جديد:\n\n` +
                            `📌 العنوان: ${title}\n` +
                            `📂 القسم: ${category}\n` +
                            `💰 السعر: ${price}\n` +
                            `📍 الموقع: ${village} (${city})\n` +
                            `📱 واتساب البائع: ${sellerWhatsapp}\n\n` +
                            `--------------------------\n` +
                            `✅ للقبول والنشر الفوري بعد استلام الرسوم، اضغط الرابط التالي:\n` +
                            `${approveUrl}\n` +
                            `--------------------------\n` +
                            `أرفق هنا صورة أو رسالة تحويل الرسوم:`;

            const whatsappUrl = `https://wa.me/${adminPhone}?text=${encodeURIComponent(message)}`;
            
            alert('تم رفع إعلانك بنجاح! سيتم توجيهك إلى واتساب لإرسال إثبات الدفع وتفعيل الإعلان.');
            window.location.href = whatsappUrl;
        });
    }

    // 4. عرض الإعلانات المقبولة وتفعيل البحث بالقرية والمواصفات في الصفحة الرئيسية
    const listingsContainer = document.getElementById('listingsContainer');
    const searchKeywordInput = document.getElementById('searchKeyword');
    const searchVillageInput = document.getElementById('searchVillage');
    const searchCategorySelect = document.getElementById('searchCategory');
    let cachedApprovedListings = [];

    function renderListings(listingsToRender) {
        if (!listingsContainer) return;

        if (listingsToRender.length === 0) {
            listingsContainer.innerHTML = '<p style="text-align: center; padding: 20px; background: white; border-radius: 8px;">لا توجد إعلانات نشطة مطابقة لبحثك في هذه المنطقة حالياً.</p>';
            return;
        }

        listingsContainer.innerHTML = '';
        listingsToRender.forEach(listing => {
            const card = document.createElement('div');
            card.className = 'listing-item';
            card.style.cssText = 'border: 1px solid #ddd; padding: 15px; margin-bottom: 15px; border-radius: 8px; background: #fff; box-shadow: 0 2px 4px rgba(0,0,0,0.02);';
            
            const cleanPhone = listing.seller_whatsapp ? listing.seller_whatsapp.replace(/[^0-9]/g, '') : '';
            const firstImg = listing.images && listing.images.length > 0 ? listing.images[0] : '';

            card.innerHTML = `
                ${firstImg ? `<img src="${firstImg}" style="width: 100%; height: 180px; object-fit: cover; border-radius: 6px; margin-bottom: 12px;">` : ''}
                <h4 style="color: #007bff; margin-bottom: 5px;">${listing.title}</h4>
                <p style="color: #555; font-size: 14px; margin-bottom: 8px;">📍 الموقع: ${listing.location || 'غير محدد'} | 💰 السعر: ${listing.price || 'غير محدد'}</p>
                <p style="color: #333; margin-bottom: 12px;">${listing.description ? listing.description.substring(0, 100) + '...' : ''}</p>
                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                    <a href="listing.html?id=${listing.id}" style="padding: 6px 14px; background: #007bff; color: white; text-decoration: none; border-radius: 4px; font-size: 14px; font-weight: bold;">عرض التفاصيل</a>
                    ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}" target="_blank" style="padding: 6px 14px; background: #25D366; color: white; text-decoration: none; border-radius: 4px; font-size: 14px; font-weight: bold;">واتساب البائع</a>` : ''}
                </div>
            `;
            listingsContainer.appendChild(card);
        });
    }

    function populateLocationsList(listings) {
        const datalist = document.getElementById('availableVillages');
        if (!datalist) return;
        const locationsSet = new Set();
        listings.forEach(item => {
            if (item.village) locationsSet.add(item.village.trim());
            if (item.city) locationsSet.add(item.city.trim());
        });
        datalist.innerHTML = '';
        locationsSet.forEach(loc => {
            const option = document.createElement('option');
            option.value = loc;
            datalist.appendChild(option);
        });
    }

    function filterListings() {
        const keyword = searchKeywordInput ? searchKeywordInput.value.trim().toLowerCase() : '';
        const villageQuery = searchVillageInput ? searchVillageInput.value.trim().toLowerCase() : '';
        const category = searchCategorySelect ? searchCategorySelect.value : 'all';

        const filtered = cachedApprovedListings.filter(item => {
            const matchKeyword = !keyword || 
                (item.title && item.title.toLowerCase().includes(keyword)) || 
                (item.description && item.description.toLowerCase().includes(keyword));
            
            const matchLocation = !villageQuery || 
                (item.village && item.village.toLowerCase().includes(villageQuery)) ||
                (item.city && item.city.toLowerCase().includes(villageQuery)) ||
                (item.location && item.location.toLowerCase().includes(villageQuery));
            
            const matchCategory = category === 'all' || item.category === category;

            return matchKeyword && matchLocation && matchCategory;
        });

        renderListings(filtered);
    }

    if (listingsContainer) {
        listingsContainer.innerHTML = '<p style="text-align: center; padding: 20px;">جاري تحميل الإعلانات من السحابة...</p>';
        
        const { data, error } = await supabaseClient
            .from('listings')
            .select('*')
            .eq('status', 'approved')
            .order('id', { ascending: false });

        if (!error && data) {
            cachedApprovedListings = data;
            populateLocationsList(cachedApprovedListings);
            renderListings(cachedApprovedListings);
        } else {
            listingsContainer.innerHTML = '<p style="text-align: center; color: red;">تعذر الاتصال بقاعدة البيانات السحابية.</p>';
        }

        if (searchKeywordInput) searchKeywordInput.addEventListener('input', filterListings);
        if (searchVillageInput) searchVillageInput.addEventListener('input', filterListings);
        if (searchCategorySelect) searchCategorySelect.addEventListener('change', filterListings);
    }
});
