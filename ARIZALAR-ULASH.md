# Saytdan kelgan arizalar

1. ZIP’ni oching. Loyiha papkasida `npm install`, so‘ng `npm start` bajaring.
2. Mavjud faol admin hisobida kiring. Menyudan “Saytdan kelgan arizalar”ni oching: `/admin/arizalar`.
3. Siz bajargan `ittat_web_leads` jadvali va `ittat_web_is_admin` funksiyasi ishlatiladi. SQL’ni qayta bajarish kerak emas.
4. Konsultatsiya, kursga yozilish va onlayn dars arizalari alohida ko‘rinadi. Har bo‘limda holat filtri, 10 tadan sahifalash, telefon havolalari va holatni yangilash mavjud. Ochiq sahifa har 30 soniyada ma’lumotlarni yangilaydi.
5. Mavjud va yangi faol adminlar alohida sahifa ruxsati tayinlamasdan kira oladi. O‘quvchilar, faol bo‘lmagan yoki o‘chirilgan adminlarga ruxsat berilmaydi. Ruxsat serverdagi SQL orqali ham tekshiriladi.
6. Birinchi saytning formalari hali Supabase’ga ulanmagan bo‘lsa, ro‘yxatlar bo‘sh turadi. Ushbu ZIP ikkinchi — admin saytiga tegishli. Keyingi qadam birinchi saytning formalarini aynan shu Supabase loyihasiga ulashdir.
7. Deploy qilishdan oldin `npm run build` bajaring yoki hostingning build buyrug‘ini ishlating. ZIP ichidagi avvalgi build papkasi siz yuborgan holatda qoldirilgan; u yangi sahifani o‘z ichiga olmaydi.

O‘zgartirilgan mavjud fayllar: src/App.jsx (route va import), src/components/Layout.jsx (faol adminlar uchun bitta menyu havolasi).
Yangi fayllar: src/pages/AdminArizalar.jsx, AdminArizalar.css, AdminArizalar.test.jsx va ushbu yo‘riqnoma.
Mavjud login, Supabase client, admin ruxsatlari, kurslar va boshqa funksiyalarga tegilmagan.

Tekshiruv: production build, yangi sahifa uchun 4 ta test, 17 ta server testi o‘tdi. test:domain asl ZIP’da ham mavjud bo‘lgan import xatosi sabab ishga tushmaydi. Jonli bazada haqiqiy arizalar bilan tekshirish bajarilmagan.
