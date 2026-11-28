# HotelX PMS — Agent Ko'rsatmalari (Project Rules)

Ushbu fayl loyiha ustida ishlaydigan barcha AI agentlar (Antigravity, Claude Code, Cursor, Codex va boshqalar) uchun majburiy ko'rsatmalarni belgilaydi.

## 1. Har bir vazifa yakunida GitHub ga Push qilish
- Har bir yakunlangan vazifa yoki muhim kod o'zgarishidan so'ng:
  1. `npx tsc --noEmit` buyrug'i bilan TypeScript xatolari yo'qligini tekshiring (0 xato bo'lishi shart).
  2. `.env.local`, `node_modules` va `.next` fayllari `.gitignore` da qolganiga ishonch hosil qiling (maxfiy kalitlarni hech qachon commit qilmang).
  3. O'zgarishlarni `git add .` qilib, tushunarli commit xabari bilan (`git commit -m "..."`) saqlang va `git push origin main` orqali GitHub repozitoriyasiga (`https://github.com/TheVoid-1/HotelX`) yuklang.

## 2. Loyiha arxitekturasi va standartlar
- **Stek:** Next.js (App Router), TypeScript, Tailwind CSS, Supabase.
- **Loyiha rejasi:** Bosqichlar va loglar `../ish-rejasi/` papkasida joylashgan.
- **Xona toifalari:** Qat'iy 5 ta toifa ishlatiladi: `Classic King`, `Deluxe Suite`, `Exec Suite`, `Royal Villa`, `Presidential Suite`.
- **Excel eksport:** Faqat `src/lib/excelExport.ts` (`exportToXlsx`) orqali native `.xlsx` formatida amalga oshiriladi (CSV yoki HTML emas).
- **Ovoz effektlari:** Faqat PMS ichki panelida (`SoundProvider.tsx`) ishlatiladi, ommaviy saytga ovoz effekti qo'shilmaydi.

## 3. Umumiy qat'iy talablar
- **Emoji taqiqlangan:** Kodda, UI matnlarida, commit xabarlarida va muloqotda emoji ishlatmang.
- **Disk cheklovi:** Barcha yuklamalar, paketlar va vositalar faqat `E:` diskda saqlanishi kerak.
- **Muloqot:** Foydalanuvchi bilan o'zbek tilida, qisqa, aniq va ortiqcha kirish so'zlarisiz muloqot qiling.
