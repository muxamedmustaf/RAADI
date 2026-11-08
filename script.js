document.addEventListener('DOMContentLoaded', () => {
    const addListingForm = document.getElementById('addListingForm');
    const imageInput = document.getElementById('listingImages');
    const previewContainer = document.getElementById('imagePreviewContainer');
    
    let uploadedImagesBase64 = [];

    // معالجة ومعاينة الصور المتعددة محلياً
    if (imageInput) {
        imageInput.addEventListener('change', (e) => {
            const files = e.target.files;
            uploadedImagesBase64 = [];
            previewContainer.innerHTML = '';

            if (files.length > 0) {
                Array.from(files).forEach(file => {
                    const reader = new FileReader();
                    reader.onload = (uploadEvent) => {
                        const base64String = uploadEvent.target.result;
                        uploadedImagesBase64.push(base64String);

                        const img = document.createElement('img');
                        img.src = base64String;
                        img.style.cssText = 'width: 80px; height: 80px; object-fit: cover; border-radius: 4px; border: 1px solid #ccc;';
                        previewContainer.appendChild(img);
                    };
                    reader.readAsDataURL(file);
                });
            }
        });
    }

    // حفظ تفاصيل الإعلان
    if (addListingForm) {
        addListingForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const title = document.getElementById('title').value;
            const category = document.getElementById('category').value;
            const price = document.getElementById('price').value;
            const location = document.getElementById('location').value;
            const description = document.getElementById('description').value;
            const sellerWhatsapp = document.getElementById('sellerWhatsapp').value;

            const newListing = {
                id: Date.now(),
                title,
                category,
                price,
                location,
                description,
                images: uploadedImagesBase64,
                sellerWhatsapp
            };

            let listings = JSON.parse(localStorage.getItem('raadiListings')) || [];
            listings.push(newListing);
            localStorage.setItem('raadiListings', JSON.stringify(listings));

            alert('تم نشر الإعلان بنجاح!');
            window.location.href = 'index.html';
        });
    }

    // عرض الإعلانات وتفعيل البحث والتصفية في الصفحة الرئيسية
    const listingsContainer = document.getElementById('listingsContainer');
    const searchKeywordInput = document.getElementById('searchKeyword');
    const searchLocationInput = document.getElementById('searchLocation');
    const searchCategorySelect = document.getElementById('searchCategory');

    function renderListings(listingsToRender) {
        if (!listingsContainer) return;

        if (listingsToRender.length === 0) {
            listingsContainer.innerHTML = '<p style="text-align: center; padding: 20px; background: white; border-radius: 8px;">لا توجد إعلانات مطابقة لبحثك حالياً.</p>';
            return;
        }

        listingsContainer.innerHTML = '';
        // عرض الأحدث أولاً
        listingsToRender.slice().reverse().forEach(listing => {
            const card = document.createElement('div');
            card.className = 'listing-item';
            card.style.cssText = 'border: 1px solid #ddd; padding: 15px; margin-bottom: 15px; border-radius: 8px; background: #fff; box-shadow: 0 2px 4px rgba(0,0,0,0.02);';
            
            const cleanPhone = listing.sellerWhatsapp ? listing.sellerWhatsapp.replace(/[^0-9]/g, '') : '';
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

    function filterListings() {
        const allListings = JSON.parse(localStorage.getItem('raadiListings')) || [];
        const keyword = searchKeywordInput ? searchKeywordInput.value.trim().toLowerCase() : '';
        const location = searchLocationInput ? searchLocationInput.value.trim().toLowerCase() : '';
        const category = searchCategorySelect ? searchCategorySelect.value : 'all';

        const filtered = allListings.filter(item => {
            const matchKeyword = !keyword || 
                (item.title && item.title.toLowerCase().includes(keyword)) || 
                (item.description && item.description.toLowerCase().includes(keyword));
            
            const matchLocation = !location || 
                (item.location && item.location.toLowerCase().includes(location));
            
            const matchCategory = category === 'all' || item.category === category;

            return matchKeyword && matchLocation && matchCategory;
        });

        renderListings(filtered);
    }

    if (listingsContainer) {
        // التحميل الأولي لجميع الإعلانات
        filterListings();

        // الاستماع الفوري للكتابة أو تغيير القسم
        if (searchKeywordInput) searchKeywordInput.addEventListener('input', filterListings);
        if (searchLocationInput) searchLocationInput.addEventListener('input', filterListings);
        if (searchCategorySelect) searchCategorySelect.addEventListener('change', filterListings);
    }
});
