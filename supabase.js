// ================= إعدادات المنصة (النسخة الآمنة والمربطة بالسحابة) =================
// لا توجد أي مفاتيح سرية هنا؛ كل الطلبات تمر عبر /api في Cloudflare Worker بأمان تام
const CONFIG = {
API_BASE: '/api',
ADMIN_PHONE: '252907000000', // رقم الإدارة للواتساب
DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=600&q=80'
};
​// ================= دوال التحقق من الإدارة (Admin Verification) =================
/
​التحقق من كلمة مرور الأدمن عبر Cloudflare Worker
​(يقرأ ADMIN_PASSWORD المخزنة في Cloudflare Secrets دون كشفها للمتصفح)
*/
async function verifyAdminPassword(password) {
try {
const response = await fetch(${CONFIG.API_BASE}/verify-admin, {
method: 'POST',
headers: {
'Content-Type': 'application/json'
},
body: JSON.stringify({ password })
});
​if (!response.ok) return false;
const data = await response.json();
return data.valid === true;
} catch (error) {
console.error('خطأ أثناء التحقق من كلمة مرور الأدمن:', error);
return false;
}
}
​// ================= دوال قاعدة البيانات عبر الوسيط الآمن (Supabase Proxy) =================
const db = {
// 1. جلب جميع الإعلانات مرتبة من الأحدث للأقدم
async getListings() {
const response = await fetch(${CONFIG.API_BASE}/rest/v1/listings?select=*&order=created_at.desc);
if (!response.ok) throw new Error('فشل في جلب الإعلانات');
return await response.json();
},
​// 2. جلب إعلان واحد محدد بواسطة الـ ID
async getListingById(id) {
const response = await fetch(${CONFIG.API_BASE}/rest/v1/listings?id=eq.${id}&select=*);
if (!response.ok) throw new Error('فشل في جلب تفاصيل الإعلان');
const data = await response.json();
return data[0] || null;
},
​// 3. إضافة إعلان جديد
async createListing(listingData) {
const response = await fetch(${CONFIG.API_BASE}/rest/v1/listings, {
method: 'POST',
headers: {
'Content-Type': 'application/json',
'Prefer': 'return=representation'
},
body: JSON.stringify(listingData)
});
if (!response.ok) throw new Error('فشل في نشر الإعلان');
return await response.json();
},
​// 4. تحديث حالة الإعلان (مثلاً: تم البيع Sold)
async updateListing(id, updates) {
const response = await fetch(${CONFIG.API_BASE}/rest/v1/listings?id=eq.${id}, {
method: 'PATCH',
headers: {
'Content-Type': 'application/json',
'Prefer': 'return=representation'
},
body: JSON.stringify(updates)
});
if (!response.ok) throw new Error('فشل في تحديث الإعلان');
return await response.json();
},
​// 5. حذف إعلان
async deleteListing(id) {
const response = await fetch(${CONFIG.API_BASE}/rest/v1/listings?id=eq.${id}, {
method: 'DELETE'
});
if (!response.ok) throw new Error('فشل في حذف الإعلان');
return true;
},
​// 6. جلب التعليقات الخاصة بإعلان معين
async getComments(listingId) {
const response = await fetch(${CONFIG.API_BASE}/rest/v1/comments?listing_id=eq.${listingId}&select=*&order=created_at.asc);
if (!response.ok) throw new Error('فشل في جلب التعليقات');
return await response.json();
},
​// 7. إضافة تعليق جديد
async addComment(commentData) {
const response = await fetch(${CONFIG.API_BASE}/rest/v1/comments, {
method: 'POST',
headers: {
'Content-Type': 'application/json',
'Prefer': 'return=representation'
},
body: JSON.stringify(commentData)
});
if (!response.ok) throw new Error('فشل في إضافة التعليق');
return await response.json();
},
​// 8. رفع صورة الإعلان إلى Supabase Storage
async uploadImage(file, bucket = 'listings') {
const fileExt = file.name.split('.').pop();
const fileName = ${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt};
const uploadPath = ${CONFIG.API_BASE}/storage/v1/object/${bucket}/${fileName};
​const response = await fetch(uploadPath, {
method: 'POST',
headers: {
'Content-Type': file.type
},
body: file
});
​if (!response.ok) throw new Error('فشل في رفع الصورة');
// إرجاع رابط الصورة العام عبر الوسيط
return ${CONFIG.API_BASE}/storage/v1/object/public/${bucket}/${fileName};
}
};
