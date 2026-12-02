# Shajara nima va uni zamonaviy qilib yasash qo‘llanmasi

## 1. Shajara, Nasabnoma va Yetti Pusht
- **Shajara** (arabcha *"daraxt"*) — insonning kelib chiqishi, ota-bobolari va avloddan-avlodga o‘tadigan qon-qarindoshlik aloqalari tizimi (ilmiy sohasi — *genealogiya*).
- **Nasabnoma** — shajaraning tarixiy yozma hujjat shakli (ism, tug‘ilgan yil, yashagan joy, kasb va hayotiy xotiralar).
- **Oila daraxti (Family Tree)** — ildizida eng keksa ajdodlar, shox-shabbalarida esa farzand va nevaralar aks etuvchi grafik tasvir.
- **Yetti pusht** — o‘zbek xalq an’anasida inson o‘zidan boshlab yettita ajdod pog‘onasini bilishi (*1. O‘zi → 2. Ota/Ona → 3. Bobo/Buvi → 4. Katta bobo → 5. Tug‘ → 6. Ud → 7. Pusht*).

## 2. Xalqaro Ma’lumotlar Modeli (GEDCOM 7.0 asosida)
Zamonaviy shajara tizimlari oddiy “daraxt” emas, balki **graf** ko‘rinishida quriladi, chunki oilada ko‘p nikohlar, ajdodlar tutashuvi va har ikki taraf (ota va ona urug‘i) bo‘ladi:
- **`Person` (`INDI`)**: Shaxs (ism, familiya, jins, tug‘ilgan/vafot yili, joyi, kasbi, surat, tarjimayi hol).
- **`Union` (`FAM`)**: Oila birligi (`partner1Id`, `partner2Id`, `childrenIds`, `marriageYear`).

## 3. Zamonaviy UI/UX Stillar
1. **Warm Archival & Midnight Obsidian** qo‘shaloq mavzulari (ko‘zni charchatmaydigan chuqur to‘q fon va muzey/arxiv ruhi beruvchi iliq krem yorug‘ fon).
2. **Contextual Minimalism**: Ekranning 85%+ qismi cheksiz pan/zoom kanvasga ajratiladi; asboblar suzuvchi glassmorphic panellarda turadi.
3. **Bento-Grid Shaxs Profili**: Yon panelda avatar, tezkor qarindosh qo‘shish tugmalari va biografik maydonlar jamlanadi.
4. **Organik Bézier bog‘lanishlar va Fokus rejimi**: Qon-qarindoshlik yaxlit chiziq, nikoh punktir chiziq bilan ko‘rsatiladi; fokus rejimi esa tanlangan shaxsning 7-pusht zanjirini yoritadi.
5. **Vektorli Eksport**: `SVG`, 2x tiniqlikdagi `PNG` va chop etishga tayyor `PDF`.
