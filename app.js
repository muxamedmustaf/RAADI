// ================= نظام الإشعارات الفورية (Realtime) =================
function setupRealtimeNotifications() {
  // الاستماع للإعلانات الجديدة فوراً عبر Supabase Realtime
  supabaseClient
    .channel('realtime-listings')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'listings' }, payload => {
      const newListing = payload.new;
      showToast(`🔔 تم نشر إعلان جديد: ${newListing.title}`);
      
      // إضافة الإعلان مباشرة للقائمة وإعادة الرسم دون الحاجة لريفريش
      allListings.unshift(newListing);
      renderListings();
    })
    .subscribe();

  // الاستماع للتعليقات الجديدة وتحديث نافذة التفاصيل تلقائياً إذا كانت مفتوحة
  supabaseClient
    .channel('realtime-comments')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, payload => {
      const newComment = payload.new;
      const container = document.getElementById('commentsContainer');
      if (container) {
        // إعادة تحميل التعليقات للإعلان الحالي
        loadComments(newComment.listing_id);
      }
    })
    .subscribe();
}

// تصميم وإنشاء شريط التنبيه البصري المتحرك (Toast)
function showToast(message) {
  const existingToast = document.getElementById('liveToast');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.id = 'liveToast';
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    background: #27ae60;
    color: #fff;
    padding: 12px 20px;
    border-radius: 12px;
    box-shadow: 0 6px 20px rgba(0,0,0,0.2);
    z-index: 10000;
    font-weight: 600;
    font-size: 0.95rem;
    animation: fadeInOut 4s ease forwards;
  `;
  
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.5s ease';
    setTimeout(() => toast.remove(), 500);
  }, 3500);
}
