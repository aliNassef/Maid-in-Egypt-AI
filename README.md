# Maid in Egypt AI

باك إند لمساعد مبيعات ذكي لخدمة Maid in Egypt. العميل بيكتب طلبه بالعامية، والمساعد بيسأله أسئلة التأهيل، ويسجّل الطلب، ويرشّح أنسب العاملات، ويعمل طلب مبدئي بـ 3 اختيارات، ويحوّل لموظف لما يلزم.

**التقنيات:** Node.js (Express 5) و PostgreSQL و Prisma 6 و Gemini API (الخطة المجانية) و Zod.

## التشغيل

المتطلبات: Node.js 22.9 أو أحدث، و PostgreSQL (محلي أو بـ Docker).

```powershell
npm install
copy .env.example .env          # وبعدين املا GEMINI_API_KEY و API_KEY
docker compose up -d            # لو مش عندك PostgreSQL متسطب
npm run db:migrate -- --name init
npm run db:seed
npm run dev
```

- `db:migrate` بيولّد ملف الـ migration من `prisma/schema.prisma` ويطبقه، وبيعمل `prisma generate`.
- `db:seed` بيضيف الخدمات و 8 عاملات بيانات وهمية للتجربة.
- مفتاح Gemini المجاني من [Google AI Studio](https://aistudio.google.com/apikey).

## التجربة

### اختبار شامل

والسيرفر شغال (`npm run dev`)، افتح terminal تاني وشغّل:

```powershell
npm run smoke
```

بيجرب الـ API key والـ validation، وبعدين بيعمل محادثة كاملة بـ 5 رسايل من رقم جديد، ويتأكد من قاعدة البيانات إن العميل والـ lead والطلب بـ 3 اختيارات والتحويل لموظف اتسجلوا. البوت بيتكلم مع Gemini فعلًا، فالردود بتختلف من مرة للتانية.

### طلب واحد يدويًا

```powershell
$headers = @{ "x-api-key" = "<API_KEY من .env>" }
$body = @{ phone = "01012345678"; message = "محتاجة عاملة نظافة بدون مبيت في مدينة نصر" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/chat/messages -Headers $headers -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

الرد:

```json
{ "conversationId": "…", "reply": "أهلًا بحضرتك…", "handedOff": false }
```

## الـ API

| Method | Path | الوصف |
| --- | --- | --- |
| GET | `/health` | فحص إن السيرفر شغال |
| POST | `/api/chat/messages` | رسالة من العميل. الـ body: `phone`، `message`، و`channel` (`app` أو `whatsapp`). محتاج header `x-api-key` |

الأخطاء: `400` بيانات غلط، `401` مفتاح غلط، `429` رسايل كتير من نفس الرقم (20 في الدقيقة)، `503` الموديل مش متاح.

### Apidog

الـ spec بيتبني من `src/docs/openapi.js`، فأي تعديل هناك يتنقل لـ Apidog بأمر واحد.

- **استيراد يدوي:** `npm run docs:export` بيكتب `openapi.json` في فولدر المشروع. في Apidog: Settings ← Import Data ← OpenAPI/Swagger، وارفع الملف.
- **مزامنة بأمر واحد:** حط `APIDOG_ACCESS_TOKEN` (الصورة الشخصية ← Account Settings ← API Access Token) و`APIDOG_PROJECT_ID` (Project Settings ← Basic Settings) في `.env`، وبعدين `npm run apidog:push`. بيعمل merge مع الـ endpoints الموجودة، ومابيمسحش أي حاجة مش موجودة في الـ spec.
- في Apidog حط قيمة `x-api-key` في الـ Environment مش جوه الـ endpoint، عشان ماتتحفظش في المشروع.

## النشر على Render (مجانًا للتجربة)

`render.yaml` بيعمل web service ببلان مجاني وقاعدة PostgreSQL مجانية، الاتنين في Frankfurt.

1. ادخل [Render](https://dashboard.render.com) بحساب GitHub.
2. New ← Blueprint، واختار الـ repo ده.
3. Render هيطلب `GEMINI_API_KEY`. حط المفتاح، و`API_KEY` بيتولّد لوحده (هتلاقيه في Environment بتاع الـ service).
4. بعد الـ deploy، الـ URL هيبقى زي `https://maid-in-egypt-ai.onrender.com`، والـ docs على `/docs`.

الـ migrations والـ seed بيشتغلوا مع كل تشغيل للسيرفر. حدود الخطة المجانية: السيرفر بينام بعد 15 دقيقة من غير طلبات وأول طلب بعدها بياخد حوالي دقيقة، وقاعدة البيانات المجانية بتنتهي بعد 30 يوم.

## الهيكل

```
prisma/
  schema.prisma          # الجداول والعلاقات
  seed.js                # بيانات تجربة وهمية
src/
  routes/                # تعريف الـ endpoints والـ rate limit
  controllers/           # تحويل الـ request لاستدعاء service
  services/              # منطق المحادثة: التاريخ، الوكيل، التحويل لموظف
  repositories/          # كل التعامل مع قاعدة البيانات (Prisma)
  agent/
    agent.js             # loop الوكيل وتنفيذ الأدوات
    system-prompt.js     # تعليمات النظام المأخوذة من اتفاقية مستوى الخدمة
    tools/               # search_maids, create_lead, create_pending_order, handoff_to_agent
  llm/gemini.client.js   # مكالمة Gemini مع retry و timeout
  middleware/            # API key، validation، error handler
  container.js           # ربط كل الطبقات ببعض
test/                    # 27 test، شغالين من غير قاعدة بيانات ومن غير مفتاح Gemini
```

## قرارات التصميم

- **الموديل مابيكتبش SQL.** كل وصوله لقاعدة البيانات عن طريق 4 أدوات محددة، وكل أداة بتتأكد من المدخلات بـ Zod.
- **بيانات العاملات الحساسة** (التليفون، البطاقة، العنوان) في جدول `maid_private` منفصل، وأداة البحث مابتقراهوش.
- **رقم العميل والـ conversation** جايين من السيرفر، مش من كلام الموديل، فمايقدرش يسجّل طلب باسم عميل تاني.
- **الجنسية** فلتر بيتستخدم بس لو العميل طلبها، والترتيب بالمنطقة ثم اللغات المشتركة ثم التقييم ثم الخبرة.
- **التحويل لموظف:** بعد `handoff_to_agent` البوت بيبطّل يرد في المحادثة دي. لحد ما endpoints الإدارة تتعمل، الموظف يغيّر `status` المحادثة لـ `closed` من `npm run db:studio`، والرسالة الجاية من العميل تفتح محادثة جديدة مع البوت.
- **رسايل Gemini** بتتخزن زي ما هي (JSONB) عشان الـ thought signatures مايضيعوش بين الرسايل.

## قبل الـ production

- **الخطة المجانية لـ Gemini:** حسب شروط Google، بيانات الخطة المجانية ممكن تتستخدم لتحسين منتجاتهم. استخدمها للتطوير، واعمل upgrade للخطة المدفوعة قبل ما تبعت بيانات عملاء حقيقيين. راجع الشروط بنفسك.
- **أسماء الموديلات بتتغير.** لو `gemini-2.5-flash` مش متاح، غيّر `GEMINI_MODEL` في `.env` لموديل من قائمة AI Studio.
- **الـ API key** مناسب لو الطلب جاي من سيرفر تاني (الباك إند الأساسي أو webhook الواتساب). لو تطبيق Flutter هيكلم السيرفر ده مباشرة، استبدله بـ JWT من نظام تسجيل الدخول، لأن أي مفتاح جوه التطبيق ممكن يتسحب.
- **رسالتين في نفس اللحظة من نفس العميل** ممكن يشتغلوا مع بعض ويتلخبط ترتيبهم في التاريخ. الحل في المرحلة الجاية: queue لكل محادثة.
- **Prisma 7** نزل وغيّر طريقة الإعداد (ملف `prisma.config.ts` و driver adapters). المشروع على Prisma 6 حاليًا لأنه مستقر، والترقية بعدين مش صعبة.

## الخطوات الجاية

1. Endpoints لمديري الحساب: عرض الـ leads والطلبات، استلام محادثة، وإدارة العاملات.
2. Webhook للواتساب (WhatsApp Business Cloud API).
3. Evals: 50 محادثة حقيقية بالعامية بنتايجها المتوقعة، تتشغل مع كل تعديل في التعليمات.
