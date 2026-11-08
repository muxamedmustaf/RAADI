document.addEventListener('DOMContentLoaded', () => {
    // معالجة نموذج إضافة إعلان جديد في صفحة add-listing.html
    const addListingForm = document.getElementById('addListingForm');
    if (addListingForm) {
        addListingForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const title = document.getElementById('title').value;
            const description = document.getElementById('description').value;
            const sellerWhatsapp = document.getElementById('sellerWhatsapp').value;

            const newListing = {
                id: Date.now(),
                title,
                description,
                sellerWhatsapp
            };

            // جلب الإعلانات السابقة أو إنشاء مصفوفة جديدة
            let listings = JSON.parse(localStorage.getItem('raadiListings')) || [];
            listings.push(newListing);
            localStorage.setItem('raadiListings', JSON.stringify(listings));

            alert('تم نشر الإعلان بنجاح!');
            window.location.href = 'index.html';
        });
    }

    // عرض الإعلانات في الصفحة الرئيسية index.html
    const listingsContainer = document.getElementById('listingsContainer');
    if (listingsContainer) {
        const listings = JSON.parse(localStorage.getItem('raadiListings')) || [];
        
        if (listings.length === 0) {
            listingsContainer.innerHTML = '<p>لا توجد إعلانات متاحة حالياً.</p>';
        } else {
            listingsContainer.innerHTML = '';
            listings.forEach(listing => {
                const card = document.createElement('div');
                card.className = 'listing-item';
                card.style.cssText = 'border: 1px solid #ddd; padding: 15px; margin-bottom: 15px; border-radius: 5px; background: #fff;';
                
                // تنظيف رقم واتساب البائع لرابط الـ API
                const cleanPhone = listing.sellerWhatsapp ? listing.sellerWhatsapp.replace(/[^0-9]/g, '') : '';

                card.innerHTML = `
                    <h4>${listing.title}</h4>
                    <p>${listing.description.substring(0, 100)}...</p>
                    <div style="margin-top: 10px;">
                        <a href="listing.html?id=${listing.id}" style="display: inline-block; padding: 5px 10px; background: #007bff; color: white; text-decoration: none; border-radius: 3px; margin-left: 10px;">عرض التفاصيل</a>
                        ${cleanPhone ? `<a href="https://wa.me/${cleanPhone}" target="_blank" style="display: inline-block; padding: 5px 10px; background: #25D366; color: white; text-decoration: none; border-radius: 3px;">واتساب البائع</a>` : ''}
                    </div>
                `;
                listingsContainer.appendChild(card);
            });
        }
    }
});
