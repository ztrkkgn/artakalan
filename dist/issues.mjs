// Tarihler İstanbul saatine göre yayın günüdür. Her gün için bir kayıt kullanılır.
export const issues = [
  {
    date: "2026-11-01",
    theme: "Terazi",
    text: "Pazarcı terazinin kefesine fazladan bir elma koyup geri aldı. “Hak geçmesin,” dedi.",
    ending: "Ezik olanı altta bırakmıştı.",
    reading: "yusuf-has-hacib",
  },
  {
    date: "2026-11-02",
    theme: "Kış",
    text: "Kömürlükten çıkarken komşu her seferinde kapının üstündeki karı süpürüyor. Adını bilmediğim birini bekler gibi eşiği hep temiz tutuyor.",
    reading: "karacaoglan",
  },
  {
    date: "2026-11-03",
    theme: "Kahvehane",
    title: "Çakmak",
    text: "Kahvede her akşam aynı köşeye oturan Şakir Bey, çayını içmeden önce ceketinin bütün ceplerini yoklar. Sonra yan masaya dönüp “Ateşin var mı?” der.\n\nGeçen hafta ona ucuz bir çakmak alıp tabağının kenarına bıraktım. Teşekkür etti, çakmağı cebine attı. Ertesi akşam yine yan masaya eğilip “Sigaran var mı?” diye sordu.",
    reading: "memduh-sevket-esendal",
  },
  {
    date: "2026-11-04",
    theme: "İz",
    text: "İnşaat ustası harç kurumadan duvarın köşesine tarih attı. Elli yıl sonra o binayı yıkan işçi, balyozu tam o rakamların üstüne indirdi.",
    reading: "kul-tigin",
  },
  {
    date: "2026-11-05",
    theme: "Telaş",
    title: "Acele",
    text: "— Kâğıtları çıkardım, imzayı attım, şimdi yetişirsem noter kapanmadan hallederim.\n— Nüfus cüzdanın?\n— Ceketimde.\n— Ceketin askıda.",
    reading: "sinasi",
  },
  {
    date: "2026-11-06",
    theme: "Ayna",
    text: "“Benim gibi bekleyen var mıdır?” diye sordu otobüs durağında yaşlı kadın. Camda kendi yüzünden başka kimse yoktu.",
    ending: "Otobüs gelince aynı soruyu şoföre de sordu.",
    reading: "mihri-hatun",
  },
  {
    date: "2026-11-07",
    theme: "Misafir",
    title: "Mutfak masası",
    text: "Teyzem çay demlenene kadar kendi mahallesindeki fırıncıyı anlatacaktı. Balkon kapısını kapatmaya gelen komşu kızı masaya oturunca söz ona geçti.\n\nOn dakika içinde kimse fırıncıyı hatırlamadı. Kız, çocukken yazları gittikleri istasyon kasabasını anlatıyordu; tren geçerken raflardaki bardakların birbirine nasıl değdiğini gösterdi. Çay soğumuştu, kimse tazelemek için kalkmadı.",
    reading: "zafer-hanim",
  },
  {
    date: "2026-11-08",
    theme: "Dayanışma",
    text: "Mirastan pay düşmediğinde akrabalar sırayla başını eğdi. Kirayı o ay karşı dükkândaki terzi tamamladı; deftere de yazmadı.",
    reading: "emine-semiye",
  },
  {
    date: "2026-11-09",
    theme: "Karar",
    text: "Yıllarca “Üstüne bir hırka al,” diyen ses o sabah çıkmadı. Kapıdan ince gömlekle çıktım.",
    ending: "Rüzgâr ilk kez üşütmedi.",
    reading: "gulten-akin",
  },
  {
    date: "2026-11-10",
    theme: "Sokak",
    text: "Penceredeki perde kıpırdadı.\nAşağıda sütçünün kasası şıngırdadı.\nMerdivende aynı ayak sesi.\nBiri geliyor. Üst kattaki saat çalmadı ama herkes kapıya baktı.",
    reading: "sevim-burak",
  },
  {
    date: "2026-11-11",
    theme: "Arşiv",
    text: "Eski bir kitabın arasından dedemin hiç anlatmadığı bir telgraf çıktı. Evde yıllardır ezbere söylenen hikâye o akşam yarıda kaldı.",
    reading: "leyla-erbil",
  },
  {
    date: "2026-11-12",
    theme: "Daire",
    title: "Üçüncü gişe",
    text: "“Bana bak,” dedi ablam, elindeki dosyayı masaya vurup, “memur yüzüme bile bakmadan ‘Eksik evrak’ diyor. Ben de ona döndüm, ‘Hanımefendi, geçen salı sizin söylediğiniz kâğıt bu’ dedim. Gözlüğünü indirdi, ‘O salı başkaydı’ dedi.”\n\nParktaki bankta ikimiz oturuyorduk ama ablam konuşurken omuzlarını kısıp memur gibi öne eğildi. Bir anda hem belediye koridorunu hem de sıranın arkasında iç çekenleri duydum.",
    reading: "tomris-uyar",
  },
  {
    date: "2026-11-13",
    theme: "Kuşak",
    text: "Annem bayramlık ayakkabılarını hâlâ gazete kâğıdına sarıp dolabın en üstüne kaldırır.",
    ending: "Altındaki gazete artık basılmıyor.",
    reading: "adalet-agaoglu",
  },
  {
    date: "2026-11-14",
    theme: "Çerçeve",
    text: "Aile fotoğrafını çekerken herkes ortada sıkıştı. Yıllar sonra çerçeveye baktığımızda, masayı toplayan halanın yalnızca kolu görünüyordu.",
    reading: "sema-kaygusuz",
  },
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
    theme: "Vardiya",
    text: "Ustabaşına sigorta girişimi sordum. “Daha adını öğrenemedim,” dedi.",
    ending: "Sekiz aydır beni ıslıkla çağırıyordu.",
  },
  {
    date: "2026-11-20",
    theme: "Borç",
    text: "Babam ölünce telefonu bana kaldı. Banka ilk aradığında “Öldü,” dedim. Dün “Cuma yatırırım,” dedim.",
  },
  {
    date: "2026-11-21",
    theme: "Cam",
    text: "İşten çıkarıldığım akşam dükkânın camını son kez sildim. İçeride patron yeni çocuğa nereleri hep pis bıraktığımı gösteriyordu.",
    reading: "metin-kacan",
  },
  {
    date: "2026-11-22",
    theme: "Yurt",
    text: "Yurtta kaloriferi yakmadılar. Camın öbür tarafında yeni yurt için kurdele kestiler. Makası bizim mutfaktan istemişlerdi.",
    reading: "kucuk-iskender",
  },
  {
    date: "2026-11-23",
    theme: "Tahliye",
    text: "Tamirat var diye bizi çıkardıkları evi üç ay sonra kiralık ilanında gördüm. Banyodaki çatlak fotoğrafta da duruyordu.",
  },
  {
    date: "2026-11-24",
    theme: "Baskı",
    text: "Matbaada “Emeğe Saygı” afişi bastık. Gece ikide, fazla mesai ücretimizi aldığımıza dair kâğıdı da biz bastık.",
    reading: "mondo-trasho",
  },
  {
    date: "2026-11-25",
    theme: "Son durak",
    text: "Son durakta şoför, “Hadi kardeşim, evine,” dedi.",
    ending: "Beni göremeyeceği yere kadar yürüdüm.",
  },
  {
    date: "2026-11-26",
    theme: "Hasret",
    text: "Doktor ağrının yerini sordu. Elimi cebimdeki son mektubun üstüne koydum. Oraya dokunmasın diye başım ağrıyor dedim.",
    reading: "fuzuli",
  },
  {
    date: "2026-11-27",
    theme: "Ev",
    title: "Bahçe anahtarı",
    text: "Taşınacağımız sabah Meryem mutfak penceresinden bir çay tabağı uzattı. Boş sandım. Üstünde altı muşmula, bir de bahçe kapısının anahtarı vardı. Anahtarı zarfın içine koyacaktık. Muşmulaların üçünü, kamyonu beklemek için kaldırıma sandalye çıkaran çocuklar yedi. Birini Meryem’in ağzına tuttum. Bandın ucunu iki eliyle çekiyordu.\n\nYeni evde ilk akşam çamaşır makinesi sallandı. Meryem makinenin bir ayağının altına çay tabağını sürüp düğmeye bastı. Karşısında yere oturmuş, tabağın ince çatlağı büyüyecek mi diye bakıyordu.",
  },
  {
    date: "2026-11-28",
    theme: "Geçim",
    title: "İç cep",
    text: "Sol dış cep: iki düğme, otobüs fişi.\nSağ dış cep: boş.\nİç cep: yarım limon, bir çay kaşığı.\n\nTamir için bırakılan paltoların ceplerini böyle kaydediyoruz. Salı günü kaşığın sahibini aradım. Limonu atarsın, dedi. Kaşığı alma. Kendisi sabahları çayını karıştırıp kaşığı oraya koyuyormuş. Sonra cebin dibine limon suyu geçiyor mu diye sordu. Dikişi söküp astarı değiştirdim. İç cebi aynı kaşığı koyup eliyle bulabileceği yere diktim.",
    reading: "guzide-sabri",
  },
  {
    date: "2026-11-29",
    theme: "Şehir",
    title: "Çay yarıda",
    text: "Yokuşta önümde bastonuyla yürüyen adam her kapıda azıcık duruyordu. Ben arkamdan gelenlere yer açayım derken onun önüne geçtim. Az sonra dükkânı açmak için çömelmiş bir kadın bana sokağın başından beri bir şey anlatır gibi baktı. Arkama dönünce, “Babanız çayını burada unuttu,” dedi. Adam yetişti, bardağı kadının elinden aldı. Kadın boş tabak getirmeye gidince adamla birlikte kepenk kalkana kadar bekledim.",
  },
  {
    date: "2026-11-30",
    theme: "Aile",
    text: "Hastaneden çıkarken babam koluma girdi. Çocukken o kolu yüzümü korumak için kaldırırdım. Merdivenleri ikimiz de yavaş indik.",
    reading: "dede-korkut",
  },
  {
    date: "2026-12-01",
    theme: "Mektup",
    text: "Annem yıllarca mektuplarımı komşuya okuttuğu için ona her seferinde iki ayrı mektup yazdım.",
  },
  {
    date: "2026-12-02",
    theme: "Zaman",
    text: "Çocukken aşamadığım duvara bugün ayağımı koyup bağcığımı bağladım.",
    reading: "yunus-emre",
  },
  {
    date: "2026-12-03",
    theme: "Mahalle",
    text: "Dünyanın gece yarısı yıkılacağını öğrendiğimiz gün apartman toplantısı dokuzda başladı.",
    ending: "Önce geçen aydan kalan konular görüşüldü.",
    reading: "huseyin-rahmi",
  },
  {
    date: "2026-12-04",
    theme: "Aile",
    text: "Nişan fotoğrafında en çok ben güldüm. Boşanacağımı söylediğimde annem o fotoğrafı çıkarıp önüme koydu.",
    reading: "fatma-aliye",
  },
  {
    date: "2026-12-05",
    theme: "Kaçamak",
    text: "“Bir sonraki vapura binelim,” dedi.",
    ending: "Bütün İstanbul o sabah bizden önce işe gitti.",
    reading: "nedim",
  },
  {
    date: "2026-12-06",
    theme: "Geçim",
    text: "Burs görüşmesine komşunun ayakkabısıyla gittim. Kendimden bahsederken ayakkabılar çıkmasın diye parmaklarımı içe kıvırdım.",
    reading: "furuzan",
  },
  {
    date: "2026-12-07",
    theme: "İş",
    text: "İşten çıkardığımız arkadaşımızla bir hatıra fotoğrafı çektirdik. Altına “Biz bir aileyiz” yazdık. Fotoğrafı siteye sığdırmak için onu yine çıkardık.",
    reading: "sabahattin-ali",
  },
  {
    date: "2026-12-08",
    theme: "Vardiya",
    text: "Gün doğmadan fırının ışığı yandı. İlk ekmeği yoğuran kadın, eve dönen son işçinin gölgesini gördü.",
    ending: "Mahalle uykusunda vardiya değiştirdi.",
    reading: "sait-faik",
  },
  {
    date: "2026-12-09",
    theme: "Emek",
    text: "Ustaya emekli olurken bir plaket verdiler. Otuz iki yılın sonunda soyadını doğru yazmışlardı.",
    reading: "orhan-veli",
  },
  {
    date: "2026-12-10",
    theme: "Aile",
    text: "İşe girdiğim gün annem gömleğimi ütüledi. Kovulduğum gün yine ütüledi. Bu kez sandalyeme asıp “Yarın geç kalk,” dedi.",
    reading: "halit-ziya",
  },
  {
    date: "2026-12-11",
    theme: "Şehir",
    title: "Kestirme",
    text: "Ulus’ta halin arkasından yukarıya iki yol çıkar. Merdivenli olanı yüz on dört adımda yürüdüm. Ters yönde sayan bir çocuk yüz dokuz dedi. Boylarımızı karşılaştırdık, ondan kısaymışım. Meğer merdivenin son on basamağını ikişer inmiş.\n\nÖbür yol nalburun önünden dolanıyor. Nalbur, kapısının önündeki somun kutularını saat on birde içeri alıyor ki pazarcı arabaları dönüşü tamamlayabilsin. İlk seferinde dükkânı kapatıyor sandım. İkinci seferinde arabaların geçmesini beklerken bir adam geldi, cebinden bir vida çıkardı. Nalbur vidayı tezgâha yan yatırdı. İkisi başlarını aynı hizaya indirip vidanın dişlerini saymaya başladılar.",
    reading: "evliya-celebi",
  },
  {
    date: "2026-12-12",
    theme: "Aile",
    title: "Ses gelmiyor",
    text: "— Ses geliyor mu, anne?\n— Geliyor, zile bastım.\n— Zile basma. Telefonu kulağına koy.\n— Koyamıyorum, kulağını göstermişsin üstüne çizgi çekmişsin.\n— O benim kulağım değil, mikrofon. Üstüne bir kere dokun.\n— Üstüne dokununca kırmızı gidiyor.\n— Tamam işte, şimdi seni duyuyorum.\n\nAnnesi, masaya bıraktığı telefonun çevresinden dolanıp mutfak penceresini açtı.\n\n— Otur biraz, dedi.\n— Oturuyorum zaten.\n— Pencereni de aç. Burada çocuklar top oynuyor. Orada ne sesi var?\n\nOğlu bilgisayarı kapattı. Bir süre ikisi de kendi odalarının dışını dinlediler. Merdivenden biri ağır ağır çıkıyordu. İkisi de önce kendi apartmanlarında sandı.",
    reading: "karagoz-muhavere",
  },
  {
    date: "2026-12-13",
    theme: "Hafıza",
    title: "Eşik",
    text: "Kız, geceleri mutfağa su içmeye giderken koridordaki altıncı karoya basmazdı. O karo oynar, ayak kalkınca bir kez daha ses çıkarırdı. Babaanne sesin ikincisinde uyanırdı. İlkini evin kendi sesi sayardı herhâlde.\n\nKırk yıl sonra, evi satın alan kadın kapıyı açtığında içeride iki işçi mutfak dolabını söküyordu. Rafın altından teneke bir şeker kutusu çıktı. Kadın kutuyu uzattı, “Sizin olabilir,” dedi. İçinde mobilyacı fişleri vardı. Tarihler evden taşındığımız yıldan sonraydı.\n\nBen gene de kutuyu açıp kapadım. Teneke tenekeye sürtününce işçilerden biri mutfaktan “Efendim?” diye seslendi. Elimi kaldırdım, sanki beni görebilirmiş gibi.",
    reading: "halide-edib",
  },
  {
    date: "2026-12-14",
    theme: "Vardiya",
    title: "İlk seferden önce",
    text: "— Camı niye açık tutuyorsunuz?\n— Buğuyu alsın diye. Isıtıcıyı açınca bana yarıyor ama arkadaki camlar hemen kör oluyor. İlk seferde altı yolcu var. Biri her sabah inerken poşetini göğsüne bastırıyor. Bir kere kapının koluna asılı kalmış.\n\n— Hep aynı yerde mi iniyor?\n— Eskiden fırının önünde. Şimdi iki durak erken iniyor.\n\nAyakkabısının altıyla paspastaki küçük taşları kapıya doğru süpürdü. İlk yolcu gelince anahtarı çevirdi. Kadının kucağında içi buğulanmış şeffaf bir poşet vardı. Yan koltuğa bıraktı. Şoför elini arkaya uzatıp kapanmayan pencereyi kendi tarafından çekti. Yolcunun elinde poşetin kulplarından kalmış iki çizgi vardı.",
    reading: "suat-dervis-roportaj",
  },
  {
    date: "2026-12-15",
    theme: "Söz",
    text: "Dedem eski bir aletin adını sorduğumda tarif etmedi. Elime sapını tutuşturup “Tahtayı şöyle sıyır, anlarsın,” dedi.",
    reading: "kasgarli-mahmud",
  },
  {
    date: "2026-12-16",
    theme: "İnat",
    text: "Belediye sokağın adını üç kez değiştirdi. Mahalleli adres tarif ederken hâlâ yıkılan çınarın yerini söylüyor.",
    ending: "Kökü asfaltı her bahar biraz daha kabartıyor.",
    reading: "pir-sultan-abdal",
  },
  {
    date: "2026-12-17",
    theme: "Tartışma",
    text: "Toplantıda iki taraf bir saat boyunca kimin haklı olduğunu saydı. Çaycı boş bardakları toplarken “Süre doldu,” dedi; ikisi de aynı anda sustu.",
    reading: "katib-celebi",
  },
  {
    date: "2026-12-18",
    theme: "Mevsim",
    text: "Kırk yıllık esnaf kepengi kapatırken yağmura bakıp gülümsedi. “Bunun kurak yazını da gördük,” dedi.",
    ending: "Kilidi çevirirken eli hiç titremedi.",
    reading: "nabi",
  },
  {
    date: "2026-12-19",
    theme: "Masa",
    title: "İki tezgâh",
    text: "Yan yana iki saatçi dükkânı vardı. Sağdakinin vitrininde kadife yastıklar üstünde parlak kasalar durur, camı günde iki kez silinirdi.\n\nSoldakinin masasında yalnız bir büyüteç, iki küçük tornavida ve kapağı açılmış eski bir cep saati vardı. Mahallede saati duran herkes önce parlak vitrine bakıp sonra soldaki kapıdan içeri girerdi.",
    reading: "ahmet-mithat",
  },
  {
    date: "2026-12-20",
    theme: "Gece",
    text: "Kalorifer borusu gece ikiyi vurunca tıkırdıyor.\nKoridor soğuk. Mutfak lambası sarı.\nPencereden geçen son tramvayın ışığı tavanı bir kez çizip gidiyor.",
    reading: "tezer-ozlu",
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
  return issues
    .filter(issue => issue.date <= date)
    .sort((first, second) => second.date.localeCompare(first.date));
}
