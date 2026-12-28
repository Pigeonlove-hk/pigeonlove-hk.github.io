import dossier from '../../data/research_dossier.json';
import audioCreditsData from '../../data/audio_credits.json';

export interface HkpdrChannel {
  id: string;
  category: string;
  name_zh: string;
  name_en: string;
  url: string;
  purpose_zh: string;
  use_for_rescue_requests: boolean;
  source_url: string;
  retrieved_at: string;
}

export interface PeckFact {
  id: string;
  tag: string;
  headline: string;
  body: string;
  citationLabel: string;
  sourceUrl: string;
}

export interface EmpathyPortraitItem {
  id: string;
  kind: 'depth-relief' | 'lamp-kiss';
  tag: string;
  title: string;
  caption: string;
  photoSrc: string;
  depthSrc?: string;
  emptyBgSrc?: string;
  leftBirdSrc?: string;
  rightBirdSrc?: string;
  loupeExif?: string;
  loupeNote?: string;
  alt: string;
}

export type SpeciesId =
  | 'rock'
  | 'white'
  | 'dove'
  | 'tree-sparrow'
  | 'red-whiskered-bulbul'
  | 'chinese-bulbul'
  | 'oriental-magpie-robin'
  | 'swinhoes-white-eye'
  | 'crested-myna'
  | 'asian-koel'
  | 'black-collared-starling'
  | 'eurasian-magpie'
  | 'black-kite'
  | 'little-egret'
  | 'night-heron'
  | 'white-wagtail'
  | 'common-tailorbird'
  | 'masked-laughingthrush'
  | 'red-billed-blue-magpie'
  | 'blue-whistling-thrush'
  | 'common-kingfisher'
  | 'white-breasted-waterhen'
  | 'yellow-crested-cockatoo';

export type SpeciesGroup = 'pigeon' | 'common';

export interface SpeciesProfile {
  id: SpeciesId;
  group: SpeciesGroup;
  tabLabel: string;
  shortLabel?: string;
  latin: string;
  statusTag: string;
  exif: string;
  photoSrc: string;
  thumbSrc?: string;
  cutoutSrc?: string;
  depthSrc?: string;
  loupeExif: string;
  loupeNote: string;
  headline: string;
  callCue: string;
  idCues: { label: string; value: string }[];
  story: string;
  empathyNote: string;
  sourceUrl: string;
  sourceLabel?: string;
}

export interface MythCardData {
  id: string;
  number: string;
  myth: string;
  verdict: string;
  takeaway: string;
  explanation: string;
  sourceLabel: string;
  sourceUrl: string;
}

export interface TriageScenario {
  id: 'grounded' | 'racing' | 'injured_white';
  label: string;
  badge: string;
  reassurance: string;
  steps: { num: string; title: string; detail: string }[];
  warningNote: string;
}

export interface GuardianBackdrop {
  id: string;
  label: string;
  caption: string;
  exif: string;
  src: string;
  /** Explicit focal point [0..1] for crisp 9:16 framing so pigeon(s) always appear cleanly above pledge copy */
  focalX: number;
  focalY: number;
  zoom: number;
  /** Optional transparent RGBA subject sprite composited cleanly into upper frame (e.g. soaring sunset pigeon) */
  overlaySprite?: {
    src: string;
    xPct: number;
    yPct: number;
    widthPct: number;
    rotateDeg?: number;
  };
}

// Strict Directory Rule: ONLY verified HKPDR channels extracted straight from data/research_dossier.json
const rawChannels = dossier.hkpdr_directory.channels as HkpdrChannel[];

const findChannel = (id: string): HkpdrChannel => {
  const ch = rawChannels.find((c) => c.id === id);
  if (!ch) throw new Error(`Missing required HKPDR channel: ${id}`);
  return ch;
};

export const HKPDR_LINKS = {
  rescueGuide: findChannel('rescue_guide_hub'),
  facebookHelpGroup: findChannel('facebook_help_group'),
  platformsHub: findChannel('platforms_hub'),
  officialWebsite: findChannel('official_website'),
  facebookPage: findChannel('facebook_fan_page'),
  charitySaleGroup: findChannel('facebook_charity_sale_group'),
  youtubeChannel: findChannel('youtube_channel'),
  instagram: findChannel('instagram_account'),
  contraceptiveMethods: findChannel('contraceptive_methods_guide'),
  contactMediaOnly: findChannel('contact_media_inquiries'),
  rescueRoutingNote: dossier.hkpdr_directory.rescue_routing_rule.contact_form_restriction_zh,
};

export const HKPDR_MOTTOES =
  dossier.hkpdr_mission_and_rescue.origin_and_mission.core_mottoes_attributed;

export const ACT1_BEATS = [
  {
    id: 'beat-crosswalk',
    exif: '22.3193° N · 114.1694° E · 35MM F/2.8',
    eyebrow: '街角同行',
    title: '斑馬線上，牠與我們趕著同一班早車',
    body: '在黃白相間的香港斑馬線上，人潮步履急促，一隻灰羽原鴿卻神態自若地沿著路緣向前散步。很多人以為牠們是闖入都市的不速之客，卻忘記原鴿早在五千至一萬年前已是人類最早馴化的飛羽夥伴——是我們先邀請牠們走進人類世界。',
    image: '/layers/act1-crosswalk-clean-bg.webp',
    pigeonCutout: '/layers/act1-crosswalk-pigeon-rgba.webp',
    alt: '香港繁忙斑馬線上與途人並肩向右散步的原鴿',
  },
  {
    id: 'beat-lamps',
    exif: '22.2819° N · 114.1585° E · 50MM F/4',
    eyebrow: '石屎海崖',
    title: '在牠眼中，這座高樓之城是祖先的海崖故鄉',
    body: '野生原鴿世代棲息於海岸峭壁與岩石平台，雙腳天生適應穩站於寬闊平石而非纖細樹枝。當人類築起唐樓簷篷、冷氣機頂與橋底凹位，原鴿在基因記憶裡認出的，正是一座座遮風擋雨的現代懸崖。',
    bgImage: '/layers/act1-lamps-bg.webp',
    midImage: '/layers/act1-lamps-mid.webp',
    alt: '三隻原鴿停歇於香港白磚牆前的圓形玻璃街燈頂部',
  },
  {
    id: 'beat-wires',
    exif: '22.3027° N · 114.1772° E · 24MM F/5.6',
    eyebrow: '抬頭之處',
    title: '同一片維港晴空，容得下繁華與羽翼',
    body: '抬頭望向香港密集的摩天大廈與電纜，幾十隻鴿子排排停在半空眺望晨光，一隻同伴剛張開雙翼掠過藍天。當我們放慢半秒腳步仰望，石屎森林的線條忽然多了幾分溫柔的呼吸感。',
    bgImage: '/layers/act1-sky-buildings.webp',
    midImage: '/layers/act1-wires-pigeons.webp',
    alt: '仰望香港摩天大樓與藍天之間停滿電線與展翅飛翔的鴿群',
  },
];

export const PECK_MICRO_FACTS: PeckFact[] = [
  {
    id: 'fact-face',
    tag: '人臉記憶',
    headline: '即使換衫換位，牠真的記得誰對牠溫柔',
    body: '巴黎城市公園實地實驗（Belguermi 等, 2011）證實，街頭野鴿能分辨友善與曾驅趕牠們的人——就算研究員互換外套與位置，牠們仍準確避開敵意者、信任曾釋出善意的面孔。',
    citationLabel: 'Frontiers in Psychology (PMC7672032)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7672032/',
  },
  {
    id: 'fact-milk',
    tag: '雙親鴿乳',
    headline: '爸爸上日更、媽媽上夜更，雙雙分泌「鴿乳」育雛',
    body: '鴿子是鳥類界極罕見的平等育兒拍檔：爸爸負責上午十時至下午四時孵蛋，媽媽守夜更；雛鳥破殼後，雙親皆會在催乳素調控下分泌含高蛋白、IgA 抗體與益生菌的「鴿乳」口對口哺育。',
    citationLabel: 'PLOS ONE (PMC3482181)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3482181/',
  },
  {
    id: 'fact-monogamy',
    tag: '終身伴侶',
    headline: '一生相守的浪漫：互相理毛與像親吻般的交喙',
    body: '原鴿奉行高度忠誠的一夫一妻制，配對後往往相伴終生。日常依偎一起輕啄伴侶頭頸梳理不到的羽毛（allopreening），既是溫柔放閃，也能安定彼此的育雛節律。',
    citationLabel: 'HKBWS Avifauna / Biparental Care Study (PMC3482181)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3482181/',
  },
  {
    id: 'fact-cognition',
    tag: '被低估的頭腦',
    headline: '懂數序、認字形，還會分辨莫奈與畢加索',
    body: '比較認知研究證實，原鴿掌握抽象數序的準確率達 73.6%（媲美恆河猴的 74%），能學習英文四字母詞彙結構，甚至能將未看過的印象派與立體派畫作正確歸類。',
    citationLabel: 'PNAS / Frontiers (PMC6988827)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6988827/',
  },
];

export const ACT2_EMPATHY_PORTRAITS: EmpathyPortraitItem[] = [
  {
    id: 'portrait-couple',
    kind: 'depth-relief',
    tag: '終身伴侶 · ALLOPREENING',
    title: '貼著臉龐閉上眼，是城市裡最安靜的承諾',
    caption:
      '配對後的原鴿夫婦幾乎形影不離，築巢時由雄鴿一根根銜來樹枝、雌鴿細心編織，寒風裡靠攏彼此取暖。移動游標或輕觸畫面，近距離感受蓬鬆羽翼的立體光影。',
    photoSrc: '/layers/act2-couple-photo.webp',
    depthSrc: '/layers/depth-couple.webp',
    loupeExif: '85MM F/1.8 · ALLOPREENING',
    loupeNote: '緊貼理毛的蓬鬆絨羽與粉羽結構',
    alt: '兩隻毛茸茸的原鴿伴侶閉眼依偎貼面互相理毛',
  },
  {
    id: 'portrait-loaf',
    kind: 'depth-relief',
    tag: '潔淨羽粉 · SUNBATHING LOAF',
    title: '蓬成一團紫綠光澤的「小麵包」，正在享受日光浴',
    caption:
      '健康鴿子非常愛乾淨，每日花大量時間理毛並分泌細緻羽粉保持羽毛乾爽；在暖陽下縮成圓滾滾的「麵包坐姿」，正是牠們感到放鬆與安心的招牌模樣。',
    photoSrc: '/layers/act2-loaf-photo.webp',
    depthSrc: '/layers/depth-loaf.webp',
    loupeExif: '105MM F/2.8 · IRIDESCENT NECK',
    loupeNote: '微米級角蛋白結構折射出紫紅與翠綠虹彩',
    alt: '在暖陽岩石上蓬鬆坐著曬太陽、頸部閃耀紫紅光澤的胖原鴿',
  },
  {
    id: 'portrait-lamp-dusk',
    kind: 'lamp-kiss',
    tag: '黃昏交喙 · TENDER BILLING',
    title: '日落街燈頂端，輕輕低頭交喙的溫柔瞬間',
    caption:
      '繁華街頭的燈罩頂部，常成為伴侶互訴衷情的小陽台。輕點街燈上的牠們，看兩隻小身影微微傾身、以鳥喙輕輕依偎致意。',
    photoSrc: '/layers/act2-lamp-couple-silhouette.webp',
    emptyBgSrc: '/layers/act2-lamp-empty-bg.webp',
    leftBirdSrc: '/layers/act2-lamp-pigeon-left.webp',
    rightBirdSrc: '/layers/act2-lamp-pigeon-right.webp',
    alt: '暖金黃昏下兩隻停在街燈頂端輕輕低頭交喙的原鴿剪影',
  },
];

export const SPECIES_PROFILES: SpeciesProfile[] = [
  {
    id: 'rock',
    group: 'pigeon',
    tabLabel: '原鴿 / 都市野鴿',
    shortLabel: '原鴿',
    latin: 'Columba livia',
    statusTag: '香港觀鳥會 Category IIB · 都市留鳥',
    exif: 'ROCK PIGEON · 30–36 CM · LIFESPAN 2.4Y WILD / 15Y+ CARE',
    photoSrc: '/layers/act2-rock-meadow-photo.webp',
    thumbSrc: '/layers/act2-rock-meadow-photo.webp',
    cutoutSrc: '/layers/rock-meadow-cutout.webp',
    loupeExif: '90MM F/2.8 · COLUMBA LIVIA',
    loupeNote: '經典灰藍翼面配雙黑斑與虹彩頸羽',
    headline: '五千年家鴿後代：披著翠綠與紫紅虹彩的城市老友',
    callCue: '低沉滾動的真實原鴿「咕—咕嚕咕—」',
    idCues: [
      { label: '體型輪廓', value: '圓潤厚實、短寬尾，羽色多變（經典灰藍配雙黑翼斑）' },
      { label: '頸部特徵', value: '陽光下閃爍翠綠與紫紅金屬光澤，沒有珍珠圓點' },
      { label: '社交習性', value: '熱愛成群於廣場、屋邨及公園草地步履輕快散步' },
    ],
    story:
      '全基因組研究（Hernández-Alonso 等, 2023）證實，全球都市原鴿皆源自美索不達米亞與地中海一帶馴化的家鴿後代。從戰地英雄信鴿 Cher Ami 到啟發達爾文寫出《物種起源》，牠們曾陪伴人類走過數千年，如今只是在人類自己建起的石屎海崖裡努力求存。',
    empathyNote:
      '在街角或公園相遇時，只需放慢半步保持友善距離、不追趕驚嚇；遇見落單無力起飛或纏線個體，請把握黃金五分鐘施援。',
    sourceUrl: 'https://avifauna.hkbws.org.hk/species/0050/006200',
  },
  {
    id: 'white',
    group: 'pigeon',
    tabLabel: '純白白鴿',
    shortLabel: '純白白鴿',
    latin: 'Columba livia (White Morph)',
    statusTag: '原鴿白色羽型 · 自然變異與野外觀察',
    exif: 'WHITE MORPH ROCK PIGEON · +73% PREDATION HAZARD PER LIGHTNESS LEVEL',
    photoSrc: '/layers/act2-white-photo.webp',
    thumbSrc: '/layers/act2-white-photo.webp',
    cutoutSrc: '/layers/white-cutout.webp',
    depthSrc: '/layers/depth-white.webp',
    loupeExif: '135MM F/2.0 · WHITE MORPH',
    loupeNote: '純白羽型在都市灰階與樹影間較為顯眼',
    headline: '雪白羽毛並非保護色：自然變異與野外考驗',
    callCue: '同屬原鴿家族，部分屬天生白羽變異，能與灰羽同伴自在同行',
    idCues: [
      {
        label: '羽毛特徵',
        value: '全身純白（屬原鴿的白色羽型或天生白化變異，多為深色眼珠，並非獨立野生品種）',
      },
      {
        label: '野外風險',
        value:
          '根據鳥類生態文獻與 GPS 追蹤研究，羽色越淺越容易被猛禽鎖定成為獵物目標（prey），受襲風險每級急升 73%',
      },
      {
        label: '城市觀察',
        value:
          '街頭白鴿既有天生白羽、熟悉野外生活的一員，亦偶有放飛或迷途家鴿；因缺乏保護色，在柏油路與樹影間格外顯眼',
      },
    ],
    story:
      '在城市街頭遇見純白白鴿，並不代表牠必然走失或需要救援——事實上，不少白鴿天生便帶有白色羽型基因，能健康警覺地隨灰羽同伴覓食與高飛。不過根據生態文獻，純白羽毛在都市灰階與樹影間難以隱蔽，確實較容易成為猛禽鎖定的獵物目標（prey），在野外的生存挑戰比一般灰羽原鴿更高。',
    empathyNote:
      '遠觀是最好的尊重：若遇見的白鴿精神飽滿、反應敏捷且能順暢起飛，牠正安好融入城市日常，無需打擾或強行捕捉；唯有在觀察到任何雀鳥出現明顯外傷、虛弱失衡或無法起飛時，才需進一步留意牠是否需要協助。',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4614540/',
  },
  {
    id: 'dove',
    group: 'pigeon',
    tabLabel: '香港原生 珠頸斑鳩',
    shortLabel: '珠頸斑鳩',
    latin: 'Spilopelia chinensis',
    statusTag: '香港觀鳥會 Category I · 原生野生留鳥',
    exif: 'EASTERN SPOTTED DOVE · 31 CM · NATIVE HK RESIDENT SINCE 1861',
    photoSrc: '/layers/act2-dove-photo.webp',
    thumbSrc: '/layers/act2-dove-photo.webp',
    cutoutSrc: '/layers/dove-cutout.webp',
    depthSrc: '/layers/depth-dove.webp',
    loupeExif: '200MM F/4.0 · SPILOPELIA CHINENSIS',
    loupeNote: '香港原生黑底白點「珍珠頸鏈」標誌羽紋',
    headline: '戴著黑底白珍珠頸鏈的屋邨晨光歌者：「咕－咕咕！」',
    callCue: '香港原生珠頸斑鳩清脆三音節「咕－咕咕！」',
    idCues: [
      { label: '體型輪廓', value: '比圓胖原鴿修長纖細，長尾羽明顯超出翼尖，展尾見白邊' },
      { label: '頸部特徵', value: '成鳥後頸有標誌性「黑底白點珍珠頸鏈」（幼鳥尚未長出）' },
      { label: '生活習慣', value: '多單獨、成對或三五小群活動，愛在短草地張開單翼曬太陽' },
    ],
    story:
      '早於 1861 年博物學家斯文豪記錄香港鳥類時，珠頸斑鳩已是本地最常見的土生土長留鳥。牠們以植物種子與榕樹落果為食，近年偶爾也會在住宅冷氣機外機頂部用幾根小樹枝築起簡樸托兒所，陪伴香港幾代人成長。',
    empathyNote:
      '若發現屋企冷氣機頂有珠頸斑鳩悄悄孵著兩隻小蛋，只需靜靜保持距離，約一個月後雛鳥便會振翅高飛，留下一段珍貴的城市自然記憶。',
    sourceUrl: 'https://avifauna.hkbws.org.hk/species/0050/006600',
  },
  // === 10 COMMON HONG KONG URBAN & PARK BIRDS ===
  {
    id: 'tree-sparrow',
    group: 'common',
    tabLabel: '樹麻雀',
    shortLabel: '樹麻雀',
    latin: 'Passer montanus',
    statusTag: '香港極常見原生留鳥 · 市區公園常客',
    exif: 'EURASIAN TREE SPARROW · 14–15 CM · URBAN RESIDENT',
    photoSrc: '/birds/tree-sparrow.webp',
    thumbSrc: '/birds/tree-sparrow.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '臉頰點著黑豆的小彈簧：屋邨簷下最活潑的「麻雀仔」',
    callCue: '輕快連串的「吱吱喳喳」節奏，晨早樹叢最熱鬧',
    idCues: [
      { label: '羽毛特徵', value: '頭頂栗棕色、潔白雙頰各有一點鮮明黑斑，背部棕褐帶黑紋' },
      { label: '常見出沒', value: '全港屋邨花槽、街頭榕樹、茶餐廳外及公園草地成小群跳行' },
      { label: '趣味生態', value: '雙腳併攏跳躍前行，愛洗「沙浴」除羽蝨，築巢於冷氣槽或屋簷洞隙' },
    ],
    story:
      '香港街頭見到的幾乎全都是「樹麻雀」而非歐美的家麻雀——只要認住頭頂一整片栗褐色與臉頰那粒可愛黑點就不會認錯。牠們雖個子嬌小，卻在城市綠地捕捉大量毛蟲與昆蟲育雛，是默默幫忙平衡園藝害蟲的熱心街坊。',
    empathyNote:
      '春夏偶見羽毛齊整、在地面短飛練習的學飛幼雀，親鳥通常就在附近樹枝守望；只要不在車道旁，靜靜讓開空間便是最好的守護。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E6%A0%91%E9%BA%BB%E9%9B%80',
    sourceLabel: '鳥類誌／維基百科（樹麻雀）',
  },
  {
    id: 'red-whiskered-bulbul',
    group: 'common',
    tabLabel: '紅耳鵯',
    shortLabel: '紅耳鵯',
    latin: 'Pycnonotus jocosus',
    statusTag: '香港極常見原生留鳥 · 「市區三寶」之一',
    exif: 'RED-WHISKERED BULBUL · 20 CM · CRESTED SONGSTER',
    photoSrc: '/birds/red-whiskered-bulbul.webp',
    thumbSrc: '/birds/red-whiskered-bulbul.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '梳起 Punk 頭、抹著腮紅的香港「高髻冠」清晨喚醒員',
    callCue: '清亮上揚的三音節口哨聲，清晨窗外元氣十足',
    idCues: [
      { label: '羽毛特徵', value: '頭頂高聳烏黑尖冠、耳後點綴鮮紅羽斑，尾下覆羽同樣呈耀眼緋紅' },
      { label: '常見出沒', value: '維多利亞公園、九龍公園、郊野林緣及住宅行道樹冠層' },
      { label: '趣味生態', value: '雜食愛吃榕果、木瓜與昆蟲，能將植物種子傳播至山坡與市區綠帶' },
    ],
    story:
      '被香港街坊親切稱為「高髻冠」的紅耳鵯，與麻雀、白頭鵯並稱本地最易遇見的「市區三寶」。一對伴侶常並肩站在枝頭左顧右盼，醒目的黑色尖羽冠隨情緒微微豎起，連剛出巢的幼鳥都頂著一撮毛茸茸的小呆毛。',
    empathyNote:
      '紅耳鵯喜歡在露台盆栽或灌木叢中築杯狀小巢，若偶遇親鳥銜著草絲來回奔忙，留一盞安靜不打擾的綠意就是最美禮物。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E7%BA%A2%E8%80%B3%E9%B9%8E',
    sourceLabel: '鳥類誌／維基百科（紅耳鵯）',
  },
  {
    id: 'chinese-bulbul',
    group: 'common',
    tabLabel: '白頭鵯',
    shortLabel: '白頭鵯',
    latin: 'Pycnonotus sinensis',
    statusTag: '香港極常見原生留鳥 · 俗稱「白頭翁」',
    exif: 'LIGHT-VENTED BULBUL · 18–19 CM · WHITE-NAPED RESIDENT',
    photoSrc: '/birds/chinese-bulbul.webp',
    thumbSrc: '/birds/chinese-bulbul.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '披著銀白後枕與橄欖綠羽翼的「白頭翁」林間樂手',
    callCue: '圓潤多變的「巧克力、巧克力」清脆轉音歌聲',
    idCues: [
      { label: '羽毛特徵', value: '黑頭配一大片雪白後枕（幼鳥偏灰褐），翼緣與背羽泛柔和黃綠色' },
      { label: '常見出沒', value: '幾乎遍布全港公園、大學校園、海濱長廊及低海拔次生林' },
      { label: '趣味生態', value: '性格好奇活潑，秋冬常與紅耳鵯混群覓食細果與花蜜' },
    ],
    story:
      '別被「白頭翁」的暱稱騙了——白頭鵯才不顯老，反而是香港公園最愛高歌的活力派。晨運時常聽見頭頂榕樹傳來抑揚頓挫的清甜歌聲，抬頭便見牠那片標誌性的白色後腦勺在葉縫間一閃而過。',
    empathyNote:
      '牠們仰賴市區結果的原生樹木（如細葉榕、大葉榕）度冬，珍惜每一棵城市老樹，便是在為整個社區的鳥類留住糧倉。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E7%99%BD%E9%A0%AD%E9%B5%AF',
    sourceLabel: '鳥類誌／維基百科（白頭鵯）',
  },
  {
    id: 'oriental-magpie-robin',
    group: 'common',
    tabLabel: '鵲鴝',
    shortLabel: '鵲鴝',
    latin: 'Copsychus saularis',
    statusTag: '香港常見原生留鳥 · 俗稱「豬屎渣」',
    exif: 'ORIENTAL MAGPIE-ROBIN · 19–21 CM · TAIL-COCKING SINGER',
    photoSrc: '/birds/oriental-magpie-robin.webp',
    thumbSrc: '/birds/oriental-magpie-robin.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '翹高長尾、黑白分明的香港街坊歌王「豬屎渣」',
    callCue: '宛如長笛般婉轉悠揚，繁殖季更會即興模仿其他鳥鳴',
    idCues: [
      { label: '羽毛特徵', value: '雄鳥烏黑帶藍光配潔白腹羽與翼斑；雌鳥呈溫柔石板灰色，尾羽常高高翹起' },
      { label: '常見出沒', value: '公園草坪、屋苑花園、村落矮牆及路燈欄杆頂端' },
      { label: '趣味生態', value: '領地意識強，清晨站在制高點婉轉高歌，喜在草地捕捉蚯蚓與小昆蟲' },
    ],
    story:
      '老一輩香港人稱牠「豬屎渣」，源於昔日鄉村常見牠在農舍泥地附近尋蟲；事實上鵲鴝可是儀態優雅的「香港歌王」，站姿挺拔、長尾一上一下輕彈，晨曦裡連串清越笛音讓石屎屋苑瞬間有了山林的靈氣。',
    empathyNote:
      '鵲鴝偏好在低矮草地捉蟲，公園保留自然落葉與少用農藥，就能讓這群愛唱歌的黑白紳士安心撫育下一代。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E9%B5%B2%E9%B4%9D',
    sourceLabel: '鳥類誌／維基百科（鵲鴝）',
  },
  {
    id: 'swinhoes-white-eye',
    group: 'common',
    tabLabel: '暗綠繡眼鳥',
    shortLabel: '暗綠繡眼鳥',
    latin: 'Zosterops simplex',
    statusTag: '香港極常見原生留鳥 · 俗稱「相思」',
    exif: "SWINHOE'S WHITE-EYE · 10–11 CM · WHITE EYE-RING",
    photoSrc: '/birds/swinhoes-white-eye.webp',
    thumbSrc: '/birds/swinhoes-white-eye.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '戴著白色小眼鏡的翠綠精靈：花叢間翻飛的「相思仔」',
    callCue: '細緻清甜的「吱—吱—」群體呼應，如風鈴輕響',
    idCues: [
      { label: '羽毛特徵', value: '體型極迷你（約 10 厘米），亮麗黃綠背羽、明黃喉部配一圈雪白眼環' },
      { label: '常見出沒', value: '公園木棉、洋紫荊花樹、灌木叢及市區綠化帶成群穿梭' },
      { label: '趣味生態', value: '靈活倒掛枝頭吸食花蜜與捕食小蚜蟲，亦是城市開花樹木的重要授粉小幫手' },
    ],
    story:
      '每年早春木棉與洋紫荊盛放時，總有一群黃綠色小圓球在花蕊間吱吱穿梭——那就是戴著白色小眼鏡的暗綠繡眼鳥。牠們成雙成對或十多隻結伴而行，偶爾並排擠在細枝上互相理毛，溫馨模樣正是「相思」美名的由來。',
    empathyNote:
      '觀賞牠們最寫意的方法，是在花開季節抬頭仰望樹冠——讓這群天生屬於枝頭的小精靈在藍天與花影裡自由歌唱。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E6%9A%97%E7%BB%BF%E7%BB%A3%E7%9C%BC%E9%B8%9F',
    sourceLabel: '鳥類誌／維基百科（暗綠繡眼鳥）',
  },
  {
    id: 'crested-myna',
    group: 'common',
    tabLabel: '八哥',
    shortLabel: '八哥',
    latin: 'Acridotheres cristatellus',
    statusTag: '香港極常見原生留鳥 · 「了哥」近親',
    exif: 'CRESTED MYNA · 25–27 CM · FRONTAL CREST & WHITE WING PATCH',
    photoSrc: '/birds/crested-myna.webp',
    thumbSrc: '/birds/crested-myna.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '額前豎起一撮帥氣黑羽冠、展翅閃現白斑的城市機靈鬼',
    callCue: '宏亮清脆又帶金屬感的多變鳴叫，偶能模仿環境聲響',
    idCues: [
      { label: '羽毛特徵', value: '全身烏黑光澤、嘴基額前有一撮標誌性黑色羽冠，飛起時翼中見醒目大白斑' },
      { label: '常見出沒', value: '全港草地、海濱公園、天橋燈柱及新界農田牧地' },
      { label: '趣味生態', value: '聰明擅於觀察環境，黃昏常成大群齊集市區特定大樹「開夜會」棲息' },
    ],
    story:
      '一身亮黑羽衣配鮮黃雙腳，八哥大搖大擺在草地上昂首闊步時總帶幾分威風。很多人遠看容易把牠跟烏鴉混淆，但只要牠展翅起飛，雙翼中央兩塊如蝴蝶般的雪白翼斑便會瞬間洩露這位香港本土留鳥的身份。',
    empathyNote:
      '黃昏路過八哥集體夜棲的大樹，會聽見此起彼落的熱鬧大合唱——那是牠們交換覓食情報、彼此守望的安全儀式。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E5%85%AB%E5%93%A5',
    sourceLabel: '鳥類誌／維基百科（八哥）',
  },
  {
    id: 'asian-koel',
    group: 'common',
    tabLabel: '噪鵑',
    shortLabel: '噪鵑',
    latin: 'Eudynamys scolopaceus',
    statusTag: '香港常見原生留鳥 · 春夏「升 Key 鳥」',
    exif: 'ASIAN KOEL · 39–46 CM · CRIMSON-EYED SPRING HERALD',
    photoSrc: '/birds/asian-koel.webp',
    thumbSrc: '/birds/asian-koel.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '讓全港市民又愛又恨的紅眼歌王：「Ko-el！」愈叫愈高音',
    callCue: '雄鳥標誌性由低到高層層升 Key 的「喔噢——喔噢！」',
    idCues: [
      { label: '羽毛特徵', value: '雄鳥全身閃藍黑配寶石般紅眼；雌鳥深褐遍布白斑，兩者尾羽皆修長' },
      { label: '常見出沒', value: '全港高大榕樹、公園密林與住宅附近樹冠層（常聞聲難見影）' },
      { label: '趣味生態', value: '典型巢寄生鳥類，把蛋悄悄託付給黑領椋鳥或喜鵲等鄰居代為孵化撫養' },
    ],
    story:
      '每逢春天來臨，香港清晨總會響起那把穿透力極強、一遍比一遍高音的「升 Key 雀」叫聲——正是一身漆黑、眼眸如紅寶石般的雄性噪鵑正在高歌求偶。雖然常把賴床的都市人叫醒，但牠也是提醒香港「春天到了」的天然報時鳥。',
    empathyNote:
      '噪鵑以果實和大型昆蟲為主食，平日大多靜靜藏身濃密樹葉裡，唯有繁殖季節才會傾盡全力放聲高唱。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E5%99%AA%E9%B5%91',
    sourceLabel: '鳥類誌／維基百科（噪鵑）',
  },
  {
    id: 'black-collared-starling',
    group: 'common',
    tabLabel: '黑領椋鳥',
    shortLabel: '黑領椋鳥',
    latin: 'Gracupica nigricollis',
    statusTag: '香港常見原生留鳥 · 公園草坪大嗓門',
    exif: 'BLACK-COLLARED STARLING · 27–30 CM · YELLOW CHEEK PATCH',
    photoSrc: '/birds/black-collared-starling.webp',
    thumbSrc: '/birds/black-collared-starling.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '圍著黑頸巾、點著金黃眼影的開朗公園「大聲公」',
    callCue: '清亮高亢的「支吾支—支吾！」二重唱，草地上超有活力',
    idCues: [
      { label: '羽毛特徵', value: '雪白頭部配顯眼金黃色眼周裸皮，頸部圍著一條寬闊漆黑「領帶」' },
      { label: '常見出沒', value: '九龍公園、沙田中央公園、草坪足球場及郊區開闊草地' },
      { label: '趣味生態', value: '在樹梢以乾草築出巨型圓球狀鳥巢，常邊高唱邊抖動翼羽宣示開心或領地' },
    ],
    story:
      '體型比八哥略大一圈的黑領椋鳥，彷彿穿著黑白禮服還圍了一條時尚黑絲巾。牠們總愛昂頭張嘴、邊震動翅膀邊與伴侶齊聲高唱，爽朗的歌聲讓整個公園草坪都洋溢著生氣。',
    empathyNote:
      '如果在香港公園大樹高處看見一個像巨型乾草球般的圓巢，抬頭細看，很可能是黑領椋鳥一家辛苦編織的溫暖小家。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E9%BB%91%E9%A2%86%E6%A4%8B%E9%B8%9F',
    sourceLabel: '鳥類誌／維基百科（黑領椋鳥）',
  },
  {
    id: 'eurasian-magpie',
    group: 'common',
    tabLabel: '喜鵲',
    shortLabel: '喜鵲',
    latin: 'Pica pica',
    statusTag: '香港常見原生留鳥 · 高智商鏡像認知鳥類',
    exif: 'EURASIAN MAGPIE · 44–46 CM · MIRROR SELF-RECOGNITION',
    photoSrc: '/birds/eurasian-magpie.webp',
    thumbSrc: '/birds/eurasian-magpie.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '認得鏡中自己、藍綠長尾閃耀金屬光澤的都市智者',
    callCue: '豪邁俐落的「喳喳喳！」響亮叫聲，遇見同伴或貓鷹即報訊',
    idCues: [
      { label: '羽毛特徵', value: '黑白分明大體型，長尾羽與肩翼在陽光下折射出瑰麗藍綠紫金屬虹彩' },
      { label: '常見出沒', value: '市區公園大樹、高架橋燈柱、新界屋苑與開闊草地' },
      { label: '趣味生態', value: '鳥類界極罕有通過「鏡像自我認知測試」的物種，並以樹枝搭出帶頂蓋的堅固球巢' },
    ],
    story:
      '科學界證實喜鵲能認出鏡子裡的自己（Prior 等, 2008），智商直逼部分靈長類動物。在香港，牠們一夫一妻共同守護龐大的枝條穹頂鳥巢，黑白修長身影掠過草坪時，陽光會在長尾掃出一道迷人的翡翠藍光。',
    empathyNote:
      '喜鵲對巢區非常忠誠且記憶力驚人，春末夏初路過樹下若聽見牠們高聲警戒，微笑繞道幾步便是對這位聰明鄰居最體貼的禮貌。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E5%96%9C%E9%B9%8A',
    sourceLabel: '鳥類誌／維基百科（喜鵲）',
  },
  {
    id: 'black-kite',
    group: 'common',
    tabLabel: '黑鳶',
    shortLabel: '黑鳶',
    latin: 'Milvus migrans',
    statusTag: '香港標誌性原生猛禽 · 俗稱「麻鷹」',
    exif: 'BLACK KITE · 55–66 CM · WINGSPAN ~145 CM · VICTORIA HARBOUR',
    photoSrc: '/birds/black-kite.webp',
    thumbSrc: '/birds/black-kite.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '乘著維港氣流盤旋天際的「麻鷹」：魚尾狀分叉長尾一眼認出',
    callCue: '悠長清亮的哨鳴「呼—哩哩哩哩」，劃過山脊與海港上空',
    idCues: [
      { label: '羽毛特徵', value: '深褐色大型猛禽，展翅翼指分明、翼底帶淺斑，尾羽呈標誌性「V 字魚尾分叉」' },
      { label: '常見出沒', value: '維多利亞港上空、太平山、香港仔避風塘、馬鞍山及全港海岸線' },
      { label: '趣味生態', value: '極擅長借上升熱氣流不拍翼滑翔，以水面死魚與殘餌為食，是海港生態清道夫' },
    ],
    story:
      '香港是全球罕見能在繁華市中心摩天大樓之間，抬頭便看見大型猛禽盤旋的城市。每逢午後暖風升起，成群黑鳶（香港人親切喚作「麻鷹」）會在維港與太平山上空張開近一米半的寬闊雙翼靜靜滑翔，守護著這座海港的天空線。',
    empathyNote:
      '只要見到高空有大型褐鳥尾端呈「燕尾／魚尾形」緩緩盤旋，那正是香港最引以為傲的天空地標——黑鳶。',
    sourceUrl: 'https://zh.wikipedia.org/zh-tw/%E9%BB%91%E9%B8%A2',
    sourceLabel: '鳥類誌／維基百科（黑鳶）',
  },
  {
    id: 'little-egret',
    group: 'common',
    tabLabel: '小白鷺',
    shortLabel: '小白鷺',
    latin: 'Egretta garzetta',
    statusTag: '香港極常見原生留鳥與冬候鳥 · 河濱優雅白影',
    exif: 'LITTLE EGRET · 55–65 CM · YELLOW TOES & BLACK BILL',
    photoSrc: '/birds/little-egret.webp',
    thumbSrc: '/birds/little-egret.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '穿著「黑絲襪與鮮黃雨靴」在城門河涉水捉魚的雪白紳士',
    callCue: '平日安靜優雅，受驚起飛時發出沙啞短促的「嘎—嘎」聲',
    idCues: [
      { label: '羽毛特徵', value: '通體雪白、尖長黑嘴配纖細黑腳，最易認是雙腳末端如「黃手套」般的鮮黃腳趾' },
      { label: '常見出沒', value: '沙田城門河、大埔林村河、屯門河、海濱防波堤及香港濕地公園' },
      { label: '趣味生態', value: '覓食時愛伸出黃腳趾在淺水裡輕輕抖動誘出小魚小蝦，繁殖季後腦更會垂下兩條修長飾羽' },
    ],
    story:
      '在香港市區河道與海濱長廊，最常見那道雪白挺拔的身影就是小白鷺。牠們站在淺水裡一動不動地凝視水面，偶爾輕抖鮮黃色腳趾驚動水底小魚再閃電出嘴，優雅模樣讓石屎明渠瞬間多了一份水墨畫氣息。',
    empathyNote:
      '海濱與明渠邊緣往往是小白鷺的日常食堂，遠觀不丟棄魚絲魚鈎，便能避免水鳥被纏足受傷。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Little_egret',
    sourceLabel: '鳥類誌／維基百科（小白鷺）',
  },
  {
    id: 'night-heron',
    group: 'common',
    tabLabel: '夜鷺',
    shortLabel: '夜鷺',
    latin: 'Nycticorax nycticorax',
    statusTag: '香港常見原生留鳥與候鳥 · 黃昏企鵝狀水鳥',
    exif: 'BLACK-CROWNED NIGHT HERON · 58–65 CM · RUBY EYES',
    photoSrc: '/birds/night-heron.webp',
    thumbSrc: '/birds/night-heron.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '縮著脖子打盹像迷你企鵝、入夜亮起紅寶石雙眼的河畔漁夫',
    callCue: '傍晚起飛覓食時常於半空發出低沉短促的「哇—哇」報訊聲',
    idCues: [
      { label: '羽毛特徵', value: '成鳥頭頂與背部泛深藍黑光澤、雙翼淡灰、紅寶石眼眸（幼鳥則滿身暖褐色斑點）' },
      { label: '常見出沒', value: '九龍公園鳥湖、沙田城門河岸石牆、海濱欄杆及魚塘樹蔭' },
      { label: '趣味生態', value: '白天常縮起長頸在岸邊樹蔭或石墩靜靜打盹，黃昏至入夜才是牠最活躍的捉魚時段' },
    ],
    story:
      '因為白天總愛把長脖子縮成一團呆立在河岸欄杆上，不少香港街坊第一眼還以為遇見「迷你企鵝」！其實夜鷺是名副其實的夜行高手，入夜後一雙大紅眼緊盯水面，靜待魚蝦游近便精準俯衝。',
    empathyNote:
      '白天見到夜鷺縮在公園池邊或河堤石墩靜止不動，牠多半只是在補眠蓄力，輕聲經過不驚擾便是最貼心的尊重。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Black-crowned_night_heron',
    sourceLabel: '鳥類誌／維基百科（夜鷺）',
  },
  {
    id: 'white-wagtail',
    group: 'common',
    tabLabel: '白鶺鴒',
    shortLabel: '白鶺鴒',
    latin: 'Motacilla alba',
    statusTag: '香港常見冬候鳥與部分留鳥 · 街頭「搖尾精靈」',
    exif: 'WHITE WAGTAIL · 18–19 CM · TAIL-PUMPING SPRINTER',
    photoSrc: '/birds/white-wagtail.webp',
    thumbSrc: '/birds/white-wagtail.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '邊小碎步快跑邊不停上下點尾的黑白小紳士：秋冬街頭常客',
    callCue: '起飛波浪滑行時響起清脆雙音節「唧鈴—唧鈴！」',
    idCues: [
      { label: '羽毛特徵', value: '簡約黑白灰三色羽毛、潔白臉頰配胸前黑色圍兜，修長尾羽總在上下輕快擺動' },
      { label: '常見出沒', value: '屋邨空地、公園廣場、海濱步道、停車場及水岸開闊硬地' },
      { label: '趣味生態', value: '走路不像麻雀跳躍而是交替快步奔跑捉小飛蟲，飛行軌跡呈明顯波浪起伏' },
    ],
    story:
      '每逢秋風初起，香港屋邨廣場與海濱長廊便會出現一隻隻穿著黑白西裝、邊走邊不停上下點著長尾的小鳥——那就是白鶺鴒。牠們彷彿永遠踩著輕快節拍器，在石地間小跑數步便俐落啄起一隻蚊蚋。',
    empathyNote:
      '白鶺鴒偶爾會在黃昏成群聚集於市區路燈明亮的行道樹過夜，抬頭聽見細碎清脆的「唧鈴」聲，便是秋冬降臨香港的溫柔信號。',
    sourceUrl: 'https://en.wikipedia.org/wiki/White_wagtail',
    sourceLabel: '鳥類誌／維基百科（白鶺鴒）',
  },
  {
    id: 'common-tailorbird',
    group: 'common',
    tabLabel: '長尾縫葉鶯',
    shortLabel: '長尾縫葉鶯',
    latin: 'Orthotomus sutorius',
    statusTag: '香港極常見原生留鳥 · 樹叢「巧手裁縫」',
    exif: 'COMMON TAILORBIRD · 10–14 CM · LEAF-STITCHING ARCHITECT',
    photoSrc: '/birds/common-tailorbird.webp',
    thumbSrc: '/birds/common-tailorbird.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '懂得用蜘蛛絲與植物纖維「縫起樹葉」築巢的屋苑灌木小裁縫',
    callCue: '身形極小卻中氣十足的響亮「吱—唧、吱—唧」連鳴',
    idCues: [
      { label: '羽毛特徵', value: '僅約 11 厘米嬌小體型，栗紅額頭、鮮亮橄欖綠背羽配一條高高翹起的細長尾羽' },
      { label: '常見出沒', value: '幾乎全港屋苑花槽、公園灌木叢、竹林與行道樹矮枝之間' },
      { label: '趣味生態', value: '名副其實的鳥界裁縫：會用尖喙在闊葉邊緣刺孔，再銜蜘蛛絲與草絲把葉緣縫成小搖籃' },
    ],
    story:
      '在香港任何一個屋苑樓下花槽，都常聽見灌木裡傳來響亮清脆的「吱唧、吱唧」，撥眼細看才發現是一位翹起長尾的栗頭小綠點。更令人驚嘆的是牠的築巢絕活——真能一針一線把幾片大樹葉縫成遮風擋雨的隱形吊床。',
    empathyNote:
      '春夏修剪屋苑灌木花槽前稍作留意，便有機會守護這些藏在闊葉背後、比茶杯還精緻的縫葉小家。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Common_tailorbird',
    sourceLabel: '鳥類誌／維基百科（長尾縫葉鶯）',
  },
  {
    id: 'masked-laughingthrush',
    group: 'common',
    tabLabel: '黑臉噪鶥',
    shortLabel: '黑臉噪鶥',
    latin: 'Pterorhinus perspicillatus',
    statusTag: '香港極常見原生留鳥 · 俗稱「七姊妹」',
    exif: 'MASKED LAUGHINGTHRUSH · 28–31 CM · SOCIAL FLOCK GUARDIAN',
    photoSrc: '/birds/masked-laughingthrush.webp',
    thumbSrc: '/birds/masked-laughingthrush.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '戴著黑色小眼罩、總愛七八隻集體熱鬧出巡的香港「七姊妹」',
    callCue: '此起彼落的響亮「標—標—」群體大合唱，林蔭間最熱鬧',
    idCues: [
      { label: '羽毛特徵', value: '全身暖棕灰羽色配修長尾羽，雙眼周圍覆蓋一塊醒目的漆黑「俠客眼罩」' },
      { label: '常見出沒', value: '維多利亞公園、香港動植物公園、太平山晨運徑及全港有樹林的屋邨公園' },
      { label: '趣味生態', value: '極度重視家族情誼，常五至十隻結伴於落葉堆翻找昆蟲與果實，並輪流在枝頭放哨' },
    ],
    story:
      '老香港親切叫牠「七姊妹」，正因為黑臉噪鶥極少孤身行動，總是一大家子七八隻浩浩蕩蕩跳進公園落葉堆翻找小蟲，一邊你一言我一語地「標—標—」大聲聊個不停，堪稱香港公園裡最具煙火氣的開心果。',
    empathyNote:
      '牠們愛在樹腳自然落葉層翻找甲蟲與幼蟲，保留一點落葉與灌木蔭庇，整隊「七姊妹」就會天天準時來訪。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Masked_laughingthrush',
    sourceLabel: '鳥類誌／維基百科（黑臉噪鶥）',
  },
  {
    id: 'red-billed-blue-magpie',
    group: 'common',
    tabLabel: '紅嘴藍鵲',
    shortLabel: '紅嘴藍鵲',
    latin: 'Urocissa erythroryncha',
    statusTag: '香港常見原生留鳥 · 山林拖尾長仙鳥',
    exif: 'RED-BILLED BLUE MAGPIE · 65–68 CM INCL. TAIL · HILLSIDE FLYER',
    photoSrc: '/birds/red-billed-blue-magpie.webp',
    thumbSrc: '/birds/red-billed-blue-magpie.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '拖著超長紫藍白邊彩尾、如彩帶般滑過半山樹冠的華麗山林客',
    callCue: '清亮高亢如笛鳴的多變叫聲，成群滑翔時呼應不斷',
    idCues: [
      { label: '羽毛特徵', value: '鮮豔橘紅長喙與雙腳、黑頭白頸、亮麗紫藍背翼，加上超過體長兩倍的藍白長尾羽' },
      { label: '常見出沒', value: '太平山、香港公園、半山住宅區、大埔滘及各區近山郊野公園與校園' },
      { label: '趣味生態', value: '家族協作育雛，常一隻接一隻列隊滑翔橫越山谷馬路，畫面如水墨彩帶飄過' },
    ],
    story:
      '走在太平山晨運徑或香港公園樹蔭下，偶爾會見一條長達半米的紫藍白色羽毛彩帶從眼前優雅滑過——那就是顏值滿分的紅嘴藍鵲。一身紅嘴、紅腳配寶藍羽翼，是香港最容易令人一眼驚豔的原生大明星。',
    empathyNote:
      '紅嘴藍鵲性格機敏且偶爾愛藏匿小果實，在山林步道偶遇時靜靜欣賞牠們列隊滑翔的英姿最為合宜。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Red-billed_blue_magpie',
    sourceLabel: '鳥類誌／維基百科（紅嘴藍鵲）',
  },
  {
    id: 'blue-whistling-thrush',
    group: 'common',
    tabLabel: '紫嘯鶇',
    shortLabel: '紫嘯鶇',
    latin: 'Myophonus caeruleus',
    statusTag: '香港常見原生留鳥 · 溪畔「煞車聲」歌者',
    exif: 'BLUE WHISTLING THRUSH · 31–35 CM · IRIDESCENT INDIGO',
    photoSrc: '/birds/blue-whistling-thrush.webp',
    thumbSrc: '/birds/blue-whistling-thrush.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '披著閃亮靛藍星點羽衣、愛在山澗石階吹出清脆「單車煞車哨」',
    callCue: '高頻清越如單車煞車般的「嘶—」長哨，清晨則會唱出悠揚長歌',
    idCues: [
      { label: '羽毛特徵', value: '深邃紫藍近黑羽衣在陽光下泛金屬靛光，胸頸綴滿細碎銀藍亮斑，配鮮明黃喙' },
      { label: '常見出沒', value: '香港公園瀑布池畔、半山明渠、龍虎山及全港近溪澗的陰涼步徑' },
      { label: '趣味生態', value: '落地時愛微微展開藍尾上下輕擺，喜在濕潤石階與溪畔捕食螺類、蚯蚓與小蟹' },
    ],
    story:
      '如果在香港公園瀑布旁或山邊小徑忽然聽見一聲清脆的「嘶—」，四處張望卻沒見單車經過，那多半是躲在陰涼石階上的紫嘯鶇在跟你打招呼！遠看一身漆黑，只要陽光一照，整身靛紫星點便會閃耀得令人屏息。',
    empathyNote:
      '紫嘯鶇偏愛清澈溪澗與陰涼大樹根部的石隙，保持山徑水源潔淨，便能一直聽見牠清越的晨間口哨。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Blue_whistling_thrush',
    sourceLabel: '鳥類誌／維基百科（紫嘯鶇）',
  },
  {
    id: 'common-kingfisher',
    group: 'common',
    tabLabel: '普通翠鳥',
    shortLabel: '普通翠鳥',
    latin: 'Alcedo atthis',
    statusTag: '香港常見留鳥與冬候鳥 · 河面閃電「魚狗」',
    exif: 'COMMON KINGFISHER · 16–17 CM · TURQUOISE DIVER',
    photoSrc: '/birds/common-kingfisher.webp',
    thumbSrc: '/birds/common-kingfisher.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '一閃而過的電光藍寶石：靜伏水岸低枝、垂直俯衝捉魚的迷你漁夫',
    callCue: '貼著水面疾飛時發出極高頻清脆的「唧—唧！」哨音',
    idCues: [
      { label: '羽毛特徵', value: '背部與翼面呈耀眼電光藍綠色、胸腹暖橙栗色、尖長直喙配嬌小圓滾身軀' },
      { label: '常見出沒', value: '香港濕地公園、城門河、南生圍、大埔海濱及有小魚的公園蓮花池' },
      { label: '趣味生態', value: '能精準計算水面折射角度垂直潛水捉魚，流線尖喙入水幾乎不濺水花，更啟發日本新幹線車頭設計' },
    ],
    story:
      '在公園水池或河畔低垂樹枝上，若忽然看見一點寶石藍光貼著水面呼嘯而過，那便是普通翠鳥（香港俗稱「魚狗」）。牠可以專注守候同一根樹枝十幾分鐘，一見小魚游近便箭般扎進水裡，叼著銀鱗小魚俐落返回枝頭。',
    empathyNote:
      '水池與河濱保留天然石岸及伸出水面一兩尺的低矮樹枝，就能為普通翠鳥留住最理想的守望台。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Common_kingfisher',
    sourceLabel: '鳥類誌／維基百科（普通翠鳥）',
  },
  {
    id: 'white-breasted-waterhen',
    group: 'common',
    tabLabel: '白胸苦惡鳥',
    shortLabel: '白胸苦惡鳥',
    latin: 'Amaurornis phoenicurus',
    statusTag: '香港常見原生留鳥 · 濕地「白面水雞」',
    exif: 'WHITE-BREASTED WATERHEN · 29–33 CM · WETLAND RUNNER',
    photoSrc: '/birds/white-breasted-waterhen.webp',
    thumbSrc: '/birds/white-breasted-waterhen.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '頂著白臉白胸、露出栗紅尾底、愛在池塘蘆葦邊小跑的「白面雞」',
    callCue: '繁殖季傍晚傳來渾厚有節奏的「苦惡、苦惡—」重覆鳴叫',
    idCues: [
      { label: '羽毛特徵', value: '背翼深石板灰、臉頰至胸腹一片雪白、尾下覆羽呈暖栗紅色，雙腿修長呈黃綠色' },
      { label: '常見出沒', value: '香港濕地公園、九龍公園水池、沙田公園河畔、新界村落荷花池與濕草地' },
      { label: '趣味生態', value: '步行時小短尾一翹一翹極富喜感，受驚時寧可邁開長腳飛快鑽進草叢多於起飛' },
    ],
    story:
      '香港街坊常叫牠「白面水雞」——明明住水邊，卻總像個害羞的快跑健將，一腳高一腳低地沿著水草與池塘邊尋覓水生昆蟲與嫩芽。春夏時節若在公園池畔遇見幾團毛茸茸的純黑小毛球緊跟在媽媽身後，那就是剛出生的可愛雛鳥！',
    empathyNote:
      '遇見白胸苦惡鳥帶着黑色小毛球過小路時，停步微笑讓一家大小先行，便是最溫暖的都市自然奇遇。',
    sourceUrl: 'https://en.wikipedia.org/wiki/White-breasted_waterhen',
    sourceLabel: '鳥類誌／維基百科（白胸苦惡鳥）',
  },
  {
    id: 'yellow-crested-cockatoo',
    group: 'common',
    tabLabel: '葵花鳳頭鸚鵡',
    shortLabel: '葵花鳳頭鸚鵡',
    latin: 'Cacatua sulphurea',
    statusTag: '香港市區珍稀野生族群 · IUCN 極危（CR）',
    exif: 'YELLOW-CRESTED COCKATOO · 33–35 CM · ~10% GLOBAL WILD POPULATION IN HK',
    photoSrc: '/birds/yellow-crested-cockatoo.webp',
    thumbSrc: '/birds/yellow-crested-cockatoo.webp',
    loupeExif: '',
    loupeNote: '',
    headline: '頭頂明黃鳳冠、把港島樹冠變成全球珍貴庇護所的雪白大鸚鵡',
    callCue: '極具穿透力的沙啞響亮「嘎—嘎！」呼喚，港島清晨常聞其聲',
    idCues: [
      { label: '羽毛特徵', value: '全身雪白配彎曲黑喙，頭頂一束可收放自如的鮮明檸檬黃鳳冠與淡黃耳頰斑' },
      { label: '常見出沒', value: '香港公園、香港動植物公園、維多利亞公園、金鐘及港島半山高大木棉與榕樹' },
      { label: '趣味生態', value: '原產印尼的極危物種（小葵花鳳頭鸚鵡），因早期逸逃而在香港成功繁衍出約二百隻、佔全球野外近一成的珍貴族群' },
    ],
    story:
      '在中環與金鐘玻璃幕牆之間，抬頭偶見成雙潔白身影閃過並展開鮮黃羽冠，那是全球極度瀕危的「小葵花鳳頭鸚鵡」（香港通稱葵花鳳頭鸚鵡）。這群在港島繁衍生息逾半世紀的自由族群，如今竟佔了全世界野外總數約一成，成為城市生態史上罕見的奇蹟。',
    empathyNote:
      '牠們依賴香港市區具天然樹洞的老樹繁衍後代，愛護每一棵百年老樹、不干擾巢洞，正是香港能守護這群極危鄰居的關鍵。',
    sourceUrl: 'https://en.wikipedia.org/wiki/Yellow-crested_cockatoo',
    sourceLabel: '鳥類誌／維基百科（小葵花鳳頭鸚鵡）',
  },
];

export const PIGEON_DOVE_SPECIES: SpeciesProfile[] = SPECIES_PROFILES.filter(
  (s) => s.group === 'pigeon'
);

export const COMMON_HK_BIRD_SPECIES: SpeciesProfile[] = SPECIES_PROFILES.filter(
  (s) => s.group === 'common'
);

// Grounded 100% in data/research_dossier.json -> myths_and_coexistence
export const MYTH_CARDS: MythCardData[] = dossier.myths_and_coexistence.myth_busting_cards.map(
  (card, index) => ({
    id: card.id,
    number: `0${index + 1}`,
    myth: card.myth_zh,
    verdict: card.verdict_zh,
    takeaway: card.short_takeaway_zh,
    explanation: card.explanation_zh,
    sourceLabel: card.citations[0]?.claim.slice(0, 48) + '…',
    sourceUrl: card.citations[0]?.source_url || 'https://hongkongpigeondoverescue.org/',
  })
);

export const COEXISTENCE_PILLARS = [
  {
    id: 'pillar-dovecote',
    eyebrow: '德國 38 市實踐 · 奧格斯堡模式',
    title: '開放式避孕鴿舍（換假蛋機制）',
    summary:
      '順應鴿子忠於固定築巢點的天性，在社區合適角落或改裝貨櫃設立專人照料的潔淨鴿舍，以假蛋溫和替換受精蛋：不驚擾親鳥、不涉任何殺害，既平穩減低繁殖率，又將絕大部分鳥糞集中清理。HKPDR 團隊更親赴德國漢諾威與不倫瑞克實地取經，把可行經驗帶回香港討論。',
    stat: '38+ 德國城市實行',
    sourceUrl: 'https://hongkongpigeondoverescue.org/blog/pigeonloftgermanytrip',
  },
  {
    id: 'pillar-ovocontrol',
    eyebrow: '西班牙巴塞隆拿 3 年實測 · 可逆非致命',
    title: '定點口服避孕方案（Ovocontrol / 尼卡巴嗪）',
    summary:
      '於高密度聚集點配合定時裝置投放含尼卡巴嗪的專用避孕顆粒，溫和阻斷鳥蛋孵化而不傷及成鳥健康，停止投放即可自然恢復生育力。巴塞隆拿自 2016 年放棄無效撲殺改推此方案後，三年內受處理鴿群數量溫和下降 55.26%。',
    stat: '-55.26% 三年人道減量',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8997112/',
  },
  {
    id: 'pillar-hk-design',
    eyebrow: '香港社區設計 · 友善建築與清潔',
    title: '溫和物理防護與濕洗維護，取代驅趕對立',
    summary:
      '在屋邨簷篷與大廈外牆採用平滑斜板等不傷鳥爪的友善建築設計，配合日常濕洗維護與妥善管理社區廚餘，既保持街道清清爽爽，又免除尖刺與驅趕帶來的傷害。支持民間專業救援與人道社區鴿舍倡議，正是成熟香港的共存智慧。',
    stat: '科學 × 設計 × 同理心',
    sourceUrl: 'https://hongkongpigeondoverescue.org/contraceptivemethods',
  },
];

export const RESCUE_TRIAGE_SCENARIOS: TriageScenario[] = [
  {
    id: 'grounded',
    label: '發現落單／唔識飛原鴿或斑鳩',
    badge: '最常見街頭狀況',
    reassurance:
      '別怕自己「唔識救」——鴿子沒有牙齒，鳥喙柔軟得傷不了人；只要你花五分鐘先把牠移離車流與野貓威脅，已經將牠的生機從零拉回。接觸後如常以梘液洗手即可。',
    steps: [
      {
        num: '01',
        title: '溫柔合翼抱起或借衣物覆蓋',
        detail:
          '若小鳥極虛弱或任由接近，用雙手由兩側輕合翅膀穩穩捧起；若牠仍會奔跑卻飛不起，慢慢引到牆邊暗處，以薄外套、圍巾或毛巾輕覆再連布抱起。',
      },
      {
        num: '02',
        title: '立即放入透氣紙箱帶回室內',
        detail:
          '切勿拍完照就留在原地等救兵！把牠放進已刺透氣孔的紙箱或紙袋，蓋上透光薄布營造幽暗安靜空間並帶回室內（有養貓狗亦只需關門分隔即可短期安置）。',
      },
      {
        num: '03',
        title: '先保暖、防嗆補水，切忌急於給予固體食物',
        detail:
          '摸摸腳仔是否冰冷，羽毛淋濕要先擦乾，並以毛巾包著暖包墊箱底。切忌急於給予麵包、餅乾或強行灌水以免嗆進氣管；待回暖後才可提供室溫稀釋電解水（清水與寶礦力 1:1），且康復前切勿沖涼。',
      },
    ],
    warningNote: '',
  },
  {
    id: 'racing',
    label: '遇到彩色腳環迷途賽鴿',
    badge: '極需安置的馴養鳥',
    reassurance:
      '戴著塑膠或金屬色環、神情疲憊又不怕人的鴿子，往往是跨境長途競翔中透支迷航的賽鴿。牠自小由人籠養，完全不懂如何在高樓車流間自行求生。',
    steps: [
      {
        num: '01',
        title: '直接溫柔接進室內紙箱休息',
        detail:
          '迷途賽鴿體力通常已瀕臨極限，容易出現嚴重脫水與低血糖。請盡快以雙手合翼捧起或輕柔引進外出籠，帶回室內安靜休養。',
      },
      {
        num: '02',
        title: '切勿憑腳環把牠送回「原賽鴿主」',
        detail:
          'HKPDR 特別提醒：在商業競翔文化下，掉隊或失速的賽鴿往往會被棄置甚至淘汰，送回原飼主反而兇多吉少。請將牠視作需要重新尋家的退休毛孩。',
      },
      {
        num: '03',
        title: '回暖補充電解水，觀察精神與體重',
        detail:
          '先讓牠安靜回氣保暖，再把盛有清水或 1:1 稀釋寶礦力的小杯放在牠面前自行飲用；待恢復飲水及正常排便後，才可少量多餐準備生穀物或十穀米。',
      },
    ],
    warningNote: '',
  },
  {
    id: 'injured_white',
    label: '撞窗受傷／玻璃幕牆撞擊',
    badge: '黃金五分鐘優先處理',
    reassurance:
      '香港高樓密布玻璃幕牆，小鳥常把倒映的藍天與綠樹誤當飛行通道而高速撞擊。遇見撞窗後頭暈呆坐、甚至流血的雀鳥，先隔絕驚嚇與二次傷害，就是最重要的一步。',
    steps: [
      {
        num: '01',
        title: '先放進暗箱靜置，懷疑撞頭切忌過度加熱',
        detail:
          '若懷疑撞窗出現腦震盪（歪頭、無法站穩、閉眼呆坐），放進鋪好毛巾的透氣暗箱靜置減壓，切勿不斷撫摸或強光照射，亦不宜使用過熱暖包。即使牠看似短暫清醒，亦切勿急於當場放飛，以免因延遲性腦部腫脹再次墜地。',
      },
      {
        num: '02',
        title: '輕微外傷可輕壓止血，切忌胡亂塗藥',
        detail:
          '如有表層流血，可用乾淨紗布輕壓或沾少許粟粉協助止血；若有明顯骨折、纏線勒肉或貓狗咬傷（細菌感染極快），必須盡快尋求合適雀鳥獸醫協助。',
      },
      {
        num: '03',
        title: '為何香港建築採用防撞鳥玻璃如此重要？',
        detail:
          '鳥類無法辨識透明或鏡面玻璃，面對香港密集玻璃幕牆倒映出的天空與樹影，往往以全速直撞造成致命腦震盪或內傷。只要在建築玻璃外側加入間距不超過 5×10 厘米的彩釉點陣、磨砂條紋或特製防撞紋理，既不影響室內採光，卻能讓飛鳥清晰識別屏障，從源頭防止無數本可避免的都市撞窗悲劇。',
      },
    ],
    warningNote: '',
  },
];

// FIX 8: Explicit per-backdrop focal coordinates (focalX, focalY, zoom) + sprite for sunset
// guarantees EVERY single selectable 9:16 Guardian Card clearly frames adorable pigeon(s) above the pledge block!
export const GUARDIAN_BACKDROPS: GuardianBackdrop[] = [
  {
    id: 'couple',
    label: '依偎毛球情侶',
    caption: '相守一生的深情伴侶',
    exif: '22.319°N 114.169°E · HONG KONG',
    src: '/layers/act2-couple-photo.webp',
    focalX: 0.5,
    focalY: 0.42,
    zoom: 1.0,
  },
  {
    id: 'dove',
    label: '原生珠頸斑鳩',
    caption: '戴著珍珠頸鏈的香港歌者',
    exif: '22.470°N 114.005°E · NATIVE HK',
    src: '/layers/act2-dove-photo.webp',
    focalX: 0.68,
    focalY: 0.42,
    zoom: 1.0,
  },
  {
    id: 'sunset',
    label: '維港暖金日落',
    caption: '同一片維港，共享每一道晚霞',
    exif: '22.293°N 114.172°E · VICTORIA HARBOUR',
    src: '/layers/act3-sunset-skyline-far.webp',
    focalX: 0.52,
    focalY: 0.48,
    zoom: 1.02,
    overlaySprite: {
      src: '/layers/pigeon-diagonal-fly.webp',
      xPct: 52,
      yPct: 37,
      widthPct: 56,
      rotateDeg: -6,
    },
  },
  {
    id: 'lamp-dusk',
    label: '街燈雙鴿黃昏',
    caption: '城中街燈上最靜好的守候',
    exif: '22.281°N 114.158°E · DUSK HK',
    src: '/layers/act2-lamp-couple-silhouette.webp',
    focalX: 0.58,
    focalY: 0.34,
    zoom: 1.04,
  },
  {
    id: 'park',
    label: '香港公園共存',
    caption: '九龍公園磚地上的羽毛鄰居',
    exif: '22.299°N 114.170°E · KOWLOON PARK',
    src: '/layers/act5-hk-park-coexistence.webp',
    focalX: 0.79,
    focalY: 0.62,
    zoom: 1.06,
  },
];

export const GUARDIAN_PLEDGES = [
  {
    id: 'same-sky',
    title: '生活在同一天空下・為無聲發聲',
    subtitle: '放慢半步、不驚嚇、不偏見，守護香港每雙小翅膀',
  },
  {
    id: 'everyone-volunteer',
    title: '人人都是義工・自己見到自己救',
    subtitle: '遇見落難鳩鴿願意停步伸手，把握黃金五分鐘',
  },
  {
    id: 'five-thousand-years',
    title: '記住五千年同行・以同理取代標籤',
    subtitle: '放慢腳步、欣賞每雙羽翼，支持香港以仁慈實現人鳥共存',
  },
];

export const AUDIO_CREDITS = audioCreditsData.tracks;

export const VERIFIED_SOURCE_SUMMARY = {
  count: dossier.meta.source_count,
  generatedAt: dossier.meta.generated_at,
  sources: dossier.verified_sources
    .filter((s) => !s.url.includes('allaboutbirds.org') && !s.url.includes('si.edu'))
    .slice(0, 17),
  allSourcesCount: dossier.verified_sources.length,
};
