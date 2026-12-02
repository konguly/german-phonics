# 德語拼讀查詢 · Deutsch lesen

給完全沒學過德文的人用的德語「自然發音」工具。輸入德文單字，把它拆成一組一組的字母（grapheme），每組下面畫底線並標出音標；按「拼讀」時每組依序發亮，最後唸出整個字。

👉 網站：https://konguly.github.io/german-phonics/

## 三個頁面
- **查單字**：任何德文字都能查。點一組字母，會說明為什麼這樣唸（例如「ch 在 a、o、u 後面讀 /x/」「字尾的 d 讀 /t/」），還可以聽例字。上方紅點是重音，「·」是音節分界。沒有德文鍵盤時可以按 ä ö ü ß 按鈕，或打 ae、oe、ue、ss。
- **發音表**：仿照英國 Systematic Synthetic Phonics 的分級，分成 Stage 1–5：
  1. 基本字母（跟英文很像）
  2. 跟英文不一樣的字母（w、v、z、j、ß、qu…）
  3. 變母音與雙母音（ä ö ü、ei、ie、eu/äu、au）
  4. 子音組合（sch、ch、sp、st、ng、nk、pf、tz、ck…）
  5. 規則（長短母音、字尾清音化、-ig、r 弱化、-er、輕聲 e、外來字）
- **字母表**：30 個字母（含 Ä Ö Ü ß）的名稱和常見發音。

## 發音資料
- `data/w/<前兩個字母>.json`：約 147,000 個德文字的國際音標。字表取自 [wordfreq](https://github.com/rspeer/wordfreq) 德文前 15 萬字，再加上 `tools/extra_words.txt`（含 ß 的字與頁面例字）；音標由 [espeak-ng](https://github.com/espeak-ng/espeak-ng)（德語）產生，再轉成一般教科書的寫法（例如 -er → /ɐ/、母音後的 r → /ɐ̯/）。
- `js/g2p.js`：用動態規劃把字母對齊到音標，依德語拼讀規則選字母組合（sch、ch、ie、ei、ah…），並產生每一組的中文說明與音節分界。
- 字典裡沒有的字：先試著拆成兩個（或三個）字典裡有的字（複合字，含連接音 s、n、en…），再不行就依拼字規則推算，頁面上會註明。
- espeak-ng 偶爾會唸錯（尤其是英文外來字和部分複合字）；`tools/build_dict.py` 裡的 `OVERRIDE` 可以手動修正。

## 聲音
整字與例字用裝置內建的德語語音（Web Speech API），優先選女聲；可以在設定裡換。沒有德語語音時頁面會說明怎麼安裝。

## 重新產生資料
```bash
pip install espeakng-loader phonemizer-fork wordfreq
cd tools
python3 build_dict.py 150000        # → ../data/w/*.json
node test_align.mjs Schule Eichhörnchen    # 看某些字怎麼拆
node check_all.mjs 20000   # 檢查常用字的對齊（需要 tools/top.txt）
```
資料改了以後，把 `js/lookup.js` 的 `DATA_V` 加一，手機上才會重新下載。

## 授權與致謝
- 發音：espeak-ng（GPL-3.0），透過 phonemizer 與 espeakng-loader 產生
- 字頻：wordfreq（資料 CC-BY-SA 4.0）
- 字型：Andika（SIL OFL）
- 本工具為個人非商業教學用途。
