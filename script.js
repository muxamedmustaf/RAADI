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

                        // إنشاء عنصر عرض مصغر للصورة المرفوعة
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

    // حفظ تفاصيل الإعلان والحقول المتعددة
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
                images: uploadedImagesBase64, // حفظ مصفوفة الصور بالكامل
                sellerWhatsapp
            };

            let listings = JSON.parse(localStorage.getItem('raadiListings')) || [];
            listings.push(newListing);
            localStorage.setItem('raadiListings', JSON.stringify(listings));

            alert('تم نشر الإعلان بنجاح مع كافة التفاصيل والصور!');
            window.location.href = 'index.html';
        });
    }

    // عرض الإعلانات في الصفحة الرئيسية index.html
    const listingsContainer = document.getElementById('listingsContainer');
    if (listingsContainer) {
        const listings = JSON.parse(localStorage.getItem('raadiListings')) || [];
        
        if (listings.length === 0) {
            listingsContainer.innerHTML = '<p style="text-align: center; padding: 20px;">لا توجد إعلانات متاحة حالياً.</p>';
        } else {
            listingsContainer.innerHTML = '';
            listings.forEach(listing => {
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
                    <div style="display: flex; gap: 10px;">
                        <a href="listing.html?id=${listing.id}" style="padding: 6px 14px; background: #007bff; color: white; text-decoration: none; border-radius: 4px; font-size: 14px; font-weight: bold;">عرض التفاصيل</a>
                        ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}" target="_blank" style="padding: 6px 14px; background: #25D366; color: white; text-decoration: none; border-radius: 4px; font-size: 14px; font-weight: bold;">واتساب البائع</a>` : ''}
                    </div>
                `;
                listingsContainer.appendChild(card);
            });
        }
    }
});
