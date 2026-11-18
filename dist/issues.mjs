// Tarihler İstanbul saatine göre yayın günüdür. Her gün için bir kayıt kullanılır.
export const issues = [
  {
    date: "2026-11-15",
    theme: "Yol",
    text: "Gece otobüsünde muavin herkese kolonya döktü. Memleketten avucumuzda kalan son şey o oldu.",
  },
  {
    date: "2026-11-16",
    theme: "Mahalle",
    text: "Mahallede son bakkal da kapanınca herkes birbirine olan borcunu ödedi. Bir daha kimse bir başkasının defterinde kalmadı.",
  },
  {
    date: "2026-11-17",
    theme: "Düğün",
    text: "Düğünde herkes gelinin ağlamasını bekledi. Gelin fırsatını bulup pastanın kenarından bir çilek yedi.",
  },
  {
    date: "2026-11-18",
    theme: "Hafıza",
    text: "Babamın ceketini yıllar sonra kapının arkasından indirdim.",
    ending: "Duvarın orası hâlâ ilk boyandığı renkteydi.",
  },
  {
    date: "2026-11-19",
    theme: "Hasret",
    text: "Doktor ağrının yerini sordu. Elimi cebimdeki son mektubun üstüne koydum. Oraya dokunmasın diye başım ağrıyor dedim.",
    reading: "fuzuli",
  },
  {
    date: "2026-11-20",
    theme: "Ev",
    text: "Ev sahibi evi boşaltmamızı istediği gün kiraz ağacı ilk meyvesini verdi. Çocuklara çekirdeklerini saklamalarını söyledim.",
  },
  {
    date: "2026-11-21",
    theme: "Geçim",
    text: "Annem ikinci el paltonun cebinde bir alışveriş listesi buldu. Kendi alamadıklarının yanına onu da astı.",
  },
  {
    date: "2026-11-22",
    theme: "Şehir",
    text: "Sabah erkenden çıkıp bütün şehri yürüdüm. Kimsenin beni beklemediğini ilk kez acele etmeden düşündüm.",
  },
  {
    date: "2026-11-23",
    theme: "Aile",
    text: "Hastaneden çıkarken babam koluma girdi. Çocukken o kolu yüzümü korumak için kaldırırdım. Merdivenleri ikimiz de yavaş indik.",
    reading: "dede-korkut",
  },
  {
    date: "2026-11-24",
    theme: "Mektup",
    text: "Annem yıllarca mektuplarımı komşuya okuttuğu için ona her seferinde iki ayrı mektup yazdım.",
  },
  {
    date: "2026-11-25",
    theme: "Zaman",
    text: "Çocukken aşamadığım duvara bugün ayağımı koyup bağcığımı bağladım.",
    reading: "yunus-emre",
  },
  {
    date: "2026-11-26",
    theme: "Mahalle",
    text: "Dünyanın gece yarısı yıkılacağını öğrendiğimiz gün apartman toplantısı dokuzda başladı.",
    ending: "Önce geçen aydan kalan konular görüşüldü.",
    reading: "huseyin-rahmi",
  },
  {
    date: "2026-11-27",
    theme: "Aile",
    text: "Nişan fotoğrafında en çok ben güldüm. Boşanacağımı söylediğimde annem o fotoğrafı çıkarıp önüme koydu.",
    reading: "fatma-aliye",
  },
  {
    date: "2026-11-28",
    theme: "Kaçamak",
    text: "“Bir sonraki vapura binelim,” dedi.",
    ending: "Bütün İstanbul o sabah bizden önce işe gitti.",
    reading: "nedim",
  },
  {
    date: "2026-11-29",
    theme: "Geçim",
    text: "Burs görüşmesine komşunun ayakkabısıyla gittim. Kendimden bahsederken ayakkabılar çıkmasın diye parmaklarımı içe kıvırdım.",
    reading: "furuzan",
  },
  {
    date: "2026-11-30",
    theme: "İş",
    text: "İşten çıkardığımız arkadaşımızla bir hatıra fotoğrafı çektirdik. Altına “Biz bir aileyiz” yazdık. Fotoğrafı siteye sığdırmak için onu yine çıkardık.",
    reading: "sabahattin-ali",
  },
  {
    date: "2026-12-01",
    theme: "Vardiya",
    text: "Gün doğmadan fırının ışığı yandı. İlk ekmeği yoğuran kadın, eve dönen son işçinin gölgesini gördü.",
    ending: "Mahalle uykusunda vardiya değiştirdi.",
    reading: "sait-faik",
  },
  {
    date: "2026-12-02",
    theme: "Emek",
    text: "Ustaya emekli olurken bir plaket verdiler. Otuz iki yılın sonunda soyadını doğru yazmışlardı.",
    reading: "orhan-veli",
  },
  {
    date: "2026-12-03",
    theme: "Aile",
    text: "İşe girdiğim gün annem gömleğimi ütüledi. Kovulduğum gün yine ütüledi. Bu kez sandalyeme asıp “Yarın geç kalk,” dedi.",
    reading: "halit-ziya",
  },
];

const istanbulCalendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function istanbulDate(now = new Date()) {
  const parts = Object.fromEntries(istanbulCalendar.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function publishedOn(date) {
  return issues.filter(issue => issue.date <= date).reverse();
}
