document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const listingId = urlParams.get('id');

    if (listingId) {
        const listings = JSON.parse(localStorage.getItem('raadiListings')) || [];
        const listing = listings.find(item => item.id == listingId);

        if (listing) {
            document.getElementById('listingTitle').textContent = listing.title;
            document.getElementById('listingDescription').textContent = listing.description;

            // تحديث زر التواصل مع البائع عبر واتساب
            const contactSellerBtn = document.getElementById('contactSellerBtn');
            if (listing.sellerWhatsapp) {
                const cleanPhone = listing.sellerWhatsapp.replace(/[^0-9]/g, '');
                contactSellerBtn.href = `https://wa.me/${cleanPhone}`;
                contactSellerBtn.style.display = 'inline-block';
            } else {
                contactSellerBtn.style.display = 'none';
            }
        } else {
            document.getElementById('listingDetails').innerHTML = '<h2>الإعلان غير موجود أو تم حذفه.</h2>';
        }
    } else {
        document.getElementById('listingDetails').innerHTML = '<h2>لم يتم تحديد أي إعلان لعرضه.</h2>';
    }
});
