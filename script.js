// script.js - المنطق البرمجي الرئيسي للواجهة وعرض القوائم من Supabase

document.addEventListener('DOMContentLoaded', async () => {
    console.log('تم تشغيل النظام بنجاح - Pure Web App');
    await fetchAndDisplayListings();
});

/**
 * جلب القوائم من قاعدة بيانات Supabase وعرضها في الصفحة الرئيسية
 */
async function fetchAndDisplayListings() {
    const container = document.getElementById('listings-container');
    
    // إذا لم تكن حاوية القوائم موجودة في الصفحة الحالية، يتم تخطي التنفيذ
    if (!container) {
        return;
    }

    try {
        // إظهار مؤشر التحميل للمستخدم
        container.innerHTML = '<p class="loading-text">جاري تحميل البيانات، يرجى الانتظار...</p>';

        // جلب البيانات من جدول listings في Supabase مرتبة تنازلياً حسب الأحدث
        const { data, error } = await window.supabaseClient
            .from('listings')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            throw error;
        }

        if (!data || data.length === 0) {
            container.innerHTML = '<p class="no-data">لا توجد قوائم مضافة حالياً.</p>';
            return;
        }

        // تفريغ الحاوية وبناء كروت العرض ديناميكياً
        container.innerHTML = '';
        data.forEach(item => {
            const card = document.createElement('div');
            card.className = 'listing-card';
            card.innerHTML = `
                <div class="listing-info">
                    <h3>${escapeHtml(item.title || 'بدون عنوان')}</h3>
                    <p>${escapeHtml(item.description || 'لا يوجد وصف متاح.')}</p>
                    <span class="price">${item.price ? '$' + item.price : ''}</span>
                    <a href="listing.html?id=${item.id}" class="details-btn">عرض التفاصيل</a>
                </div>
            `;
            container.appendChild(card);
        });

    } catch (err) {
        console.error('خطأ أثناء جلب القوائم:', err.message);
        container.innerHTML = `<p class="error-text">حدث خطأ أثناء تحميل البيانات: ${escapeHtml(err.message)}</p>`;
    }
}

/**
 * دالة أمان لتطهير النصوص المدخلة وحمايتها من ثغرات الحقن (XSS)
 */
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
