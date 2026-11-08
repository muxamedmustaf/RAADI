document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const listingId = urlParams.get('id');

    if (listingId) {
        const listings = JSON.parse(localStorage.getItem('raadiListings')) || [];
        const listing = listings.find(item => item.id == listingId);

        if (listing) {
            document.getElementById('listingTitle').textContent = listing.title;
            
            // إضافة تفاصيل القسم، السعر، والموقع لو توفرت العناصر
            const detailsBox = document.getElementById('listingDetails');
            
            // تحديث الوصف والمعلومات الإضافية
            document.getElementById('listingDescription').innerHTML = `
                <p style="margin-bottom: 10px;"><strong>التصنيف:</strong> ${listing.category || 'عام'}</p>
                <p style="margin-bottom: 10px;"><strong>السعر:</strong> ${listing.price || 'غير محدد'}</p>
                <p style="margin-bottom: 15px;"><strong>الموقع:</strong> ${listing.location || 'غير محدد'}</p>
                <hr style="border: 0; border-top: 1px solid #eee; margin: 15px 0;">
                <p style="white-space: pre-line; line-height: 1.8;">${listing.description}</p>
            `;

            // عرض معرض الصور المتعددة إذا وجدت
            if (listing.images && listing.images.length > 0) {
                const galleryContainer = document.createElement('div');
                galleryContainer.style.cssText = 'display: flex; gap: 10px; flex-wrap: wrap; margin: 20px 0;';
                
                listing.images.forEach(imgSrc => {
                    const img = document.createElement('img');
                    img.src = imgSrc;
                    img.style.cssText = 'width: 120px; height: 120px; object-fit: cover; border-radius: 6px; border: 1px solid #ddd; cursor: pointer;';
                    galleryContainer.appendChild(img);
                });
                
                detailsBox.insertBefore(galleryContainer, document.getElementById('listingDescription'));
            }

            // تحديث زر التواصل مع البائع عبر واتساب
            const contactSellerBtn = document.getElementById('contactSellerBtn');
            if (listing.sellerWhatsapp && contactSellerBtn) {
                const cleanPhone = listing.sellerWhatsapp.replace(/[^0-9]/g, '');
                contactSellerBtn.href = `https://wa.me/${cleanPhone}`;
                contactSellerBtn.style.display = 'inline-block';
            } else if (contactSellerBtn) {
                contactSellerBtn.style.display = 'none';
            }
        } else {
            document.getElementById('listingDetails').innerHTML = '<h2>الإعلان غير موجود أو تم حذفه.</h2>';
        }
    } else {
        document.getElementById('listingDetails').innerHTML = '<h2>لم يتم تحديد أي إعلان لعرضه.</h2>';
    }
});
