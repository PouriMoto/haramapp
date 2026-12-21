export interface Banner {
  id: string
  kind: 'ad' | 'campaign'
  placement: 'home' | 'messages' | 'both'
  image?: string
  title?: string
  text?: string
  alt?: string
  sponsor?: string
  href?: string
  startsAt?: string
  endsAt?: string
  weight: number
}

export interface HijriRange { fromMonth: number; fromDay: number; toMonth: number; toDay: number }
/** بازهٔ ماه/روز شمسی (فروردین=۱ … اسفند=۱۲)؛ هر سال تکرار می‌شود */
export type JalaliRange = HijriRange

/** مناسبت (data/content.json → occasions). hijri = قاعدهٔ سالانه؛ ranges = بازهٔ میلادیِ ویژهٔ یک سال (جایگزین hijri همان سال) */
export interface OccasionDef {
  id: string
  title: string
  text?: string
  category?: string
  hijri?: HijriRange
  jalali?: JalaliRange
  ranges?: { from: string; to: string }[]
  /** قاعدهٔ ویژه: چهارشنبه‌سوری = سه‌شنبه و چهارشنبهٔ آخر سال شمسی (تاریخ ثابت ندارد) */
  special?: 'chaharshanbe-suri'
  priority: number
}

export interface Category {
  id: string
  title: string
  order: number
}

/** یک صوتِ قابل‌انتخاب برای دعا؛ label نمایشی (قاری یا بخش)، reciter/part اگر قابل‌تفکیک بود */
export interface AudioChoice {
  id: string
  label: string
  reciter?: string
  part?: string
  src: string
  default?: boolean
}

export interface Prayer {
  id: string
  title: string
  text: string // مسیر نسبی داخل رسانه
  audio?: string // صوت پیش‌فرض (سازگار با قبل)
  audios?: AudioChoice[] // همهٔ صوت‌های قابل‌انتخاب؛ پیش‌فرض اول
  /** parts = بخش‌های پشت‌سرهم یک دعا؛ reciters = قاری‌های مختلف همان متن */
  audioMode?: 'parts' | 'reciters'
  libraryRef?: string
  order: number
  pinned: boolean
  categories: string[]
  addedAt: string
}

export interface Music {
  id: string
  title: string
  artist: string
  src: string
  cover?: string
  order: number
  pinned: boolean
  categories: string[]
  addedAt: string
}

export interface HeroVideo {
  src: string
  poster?: string
}

/** ویدیوی آپارات؛ aparat = شناسهٔ ویدیو (مثلاً ckn3o4e) */
export interface VideoItem {
  id: string
  title: string
  aparat: string
  poster?: string
  featured: boolean // ویدیوی معرفی؛ اول صفحهٔ اصلی
  order: number
  pinned: boolean
  categories: string[]
  addedAt: string
}

/** کارت لینک بیرونی در صفحهٔ اصلی (قرآن نئون، پخش زندهٔ حرم …)؛ فقط https */
export interface HomeLink {
  id: string
  title: string
  subtitle?: string
  url: string
  fallbackUrl?: string
  icon: 'quran' | 'live' | 'estekhareh' | 'hafez' | 'link'
  image?: string
  /** true → داخل اپ در iframe باز می‌شود */
  embed?: boolean
}

export interface LiveStream { id: string; title: string; hls: string }

export interface Manifest {
  version: 1
  generatedAt: string
  video?: HeroVideo
  categories: Category[]
  occasions: OccasionDef[]
  /** جابه‌جایی تقویم قمری (روز)، برای هماهنگی با اعلام رسمی؛ -۲ تا ۲ */
  hijriOffsetDays: number
  banners: Banner[]
  links: HomeLink[]
  streams: LiveStream[]
  videos: VideoItem[]
  prayers: Prayer[]
  music: Music[]
}
