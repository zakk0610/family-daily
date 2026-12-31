import { ExpenseCategory, FoodIconKey, StorageZone } from '../types/models';

export interface SmartMatchResult {
  isFood: boolean;
  category: ExpenseCategory;
  zoneKind: StorageZone['kind'];
  suggestedDays: number;
  icon?: FoodIconKey;
  coreBadgeText: string; // Clean 1-2 char label when no photo/icon matches
  matchedRule?: string;
}

interface KeywordRule {
  label: string;
  keywords: string[];
  isFood: boolean;
  category: ExpenseCategory;
  zoneKind: StorageZone['kind'];
  days: number;
  icon?: FoodIconKey;
}

const KEYWORD_RULES: KeywordRule[] = [
  // Non-food household / kids / medical first so "衛生紙 / 洗碗精 / 尿布 / 維他命" never pollute fridge
  {
    label: '日用清潔耗材',
    keywords: ['衛生紙', '紙巾', '面紙', '濕紙巾', '洗碗精', '洗衣', '柔衣', '漂白', '清潔', '沐浴', '洗髮', '牙膏', '牙刷', '垃圾袋', '保鮮膜', '鋁箔', '海綿', '電池', '拖把', '衛生棉', '化妝棉'],
    isFood: false,
    category: 'household',
    zoneKind: 'pantry',
    days: 365,
  },
  {
    label: '育兒教育用品',
    keywords: ['尿布', '奶瓶', '鉛筆', '文具', '蠟筆', '作業', '故事書', '童書', '玩具', '水壺', '書包', '安親', '才藝', '學費', '兒童'],
    isFood: false,
    category: 'kids',
    zoneKind: 'pantry',
    days: 365,
  },
  {
    label: '醫療保健品',
    keywords: ['葉黃素', '維他命', '益生菌', '膠原蛋白', '魚油', '鈣片', '保健', '藥', '口罩', 'OK繃', '診所', '掛號', '貼布'],
    isFood: false,
    category: 'medical',
    zoneKind: 'pantry',
    days: 180,
  },
  // Frozen foods (check before general meat/seafood so "冷凍牛排 / 冷凍莓果 / 冷凍水餃" routes to freezer)
  {
    label: '冷凍熟食與冰品',
    keywords: ['冷凍', '水餃', '鍋貼', '包子', '饅頭', '湯圓', '蔥油餅', '抓餅', '雞塊', '唐揚雞', '薯條', '披薩', '冰淇淋', '雪糕', '冰棒', '貢丸', '花枝丸', '魚丸', '毛豆', '冷凍莓'],
    isFood: true,
    category: 'frozen',
    zoneKind: 'freezer',
    days: 60,
    icon: 'dumpling',
  },
  // Dairy & beverages -> fridge door
  {
    label: '乳品與飲品',
    keywords: ['鮮乳', '鮮奶', '牛奶', '牛乳', '豆漿', '燕麥奶', '米漿', '優酪乳', '多多', '奶茶', '綠茶', '紅茶', '果汁', '咖啡', '拿鐵', '冷泡茶', '氣泡水'],
    isFood: true,
    category: 'fresh',
    zoneKind: 'door',
    days: 8,
    icon: 'milk',
  },
  // Sauces & condiments -> fridge door
  {
    label: '醬料與調味',
    keywords: ['醬油', '蠔油', '胡麻醬', '沙拉醬', '美乃滋', '番茄醬', '烤肉醬', '沙茶', '果醬', '花生醬', '蜂蜜', '味醂', '醋', '辣椒醬', '味噌', '高湯'],
    isFood: true,
    category: 'snacks',
    zoneKind: 'door',
    days: 90,
  },
  // Fruits -> produce drawer
  {
    label: '新鮮水果',
    keywords: ['草莓', '藍莓', '櫻桃', '葡萄', '蘋果', '香蕉', '奇異果', '酪梨', '橘子', '柳丁', '芭樂', '蓮霧', '芒果', '西瓜', '木瓜', '水梨', '火龍果', '鳳梨', '檸檬', '百香果', '小番茄', '水果'],
    isFood: true,
    category: 'fresh',
    zoneKind: 'produce',
    days: 5,
    icon: 'strawberry',
  },
  // Vegetables & mushrooms -> produce drawer
  {
    label: '生鮮蔬果菇類',
    keywords: ['高麗菜', '青江菜', '空心菜', '菠菜', '地瓜葉', '小白菜', '花椰菜', '大陸妹', '美生菜', '青菜', '蔬菜', '青蔥', '蔥', '蒜', '薑', '洋蔥', '紅蘿蔔', '白蘿蔔', '馬鈴薯', '地瓜', '玉米', '小黃瓜', '絲瓜', '苦瓜', '番茄', '茄子', '甜椒', '青椒', '香菇', '杏鮑菇', '金針菇', '鴻喜菇', '木耳', '豆芽'],
    isFood: true,
    category: 'fresh',
    zoneKind: 'produce',
    days: 4,
    icon: 'cabbage',
  },
  // Meat & seafood -> fridge (or freezer if vacuum bulk)
  {
    label: '生鮮肉品海鮮',
    keywords: ['牛排', '牛小排', '牛肉', '里肌', '五花', '梅花豬', '豬肉', '絞肉', '松阪豬', '雞胸', '雞腿', '雞肉', '羊肉', '鮭魚', '鯛魚', '鯖魚', '鱈魚', '白蝦', '草蝦', '蝦仁', '干貝', '透抽', '蛤蜊', '海鮮', '魚片', '培根', '火腿', '香腸', '熱狗'],
    isFood: true,
    category: 'fresh',
    zoneKind: 'fridge',
    days: 4,
    icon: 'beef',
  },
  // Eggs
  {
    label: '蛋類',
    keywords: ['雞蛋', '土雞蛋', '洗選蛋', '鴨蛋', '皮蛋', '鹹蛋', '茶葉蛋', '溫泉蛋', '鳥蛋'],
    isFood: true,
    category: 'fresh',
    zoneKind: 'fridge',
    days: 14,
    icon: 'egg',
  },
  // Tofu & soy / cheese / yogurt
  {
    label: '豆製品與乳酪優格',
    keywords: ['豆腐', '豆干', '豆包', '豆皮', '百頁', '優格', '起司', '乳酪', '奶油', '布丁', '茶碗蒸', '泡菜', '涼麵'],
    isFood: true,
    category: 'fresh',
    zoneKind: 'fridge',
    days: 7,
    icon: 'tofu',
  },
  // Bakery / bread
  {
    label: '麵包與烘焙',
    keywords: ['吐司', '麵包', '貝果', '可頌', '餐包', '蛋糕', '瑪芬', '鬆餅', '銅鑼燒', '蛋塔', '司康'],
    isFood: true,
    category: 'snacks',
    zoneKind: 'pantry',
    days: 4,
    icon: 'bread',
  },
  // Snacks, nuts, dry pantry goods
  {
    label: '零食乾貨常溫',
    keywords: ['堅果', '腰果', '杏仁', '洋芋片', '餅乾', '海苔', '巧克力', '糖果', '果凍', '泡麵', '乾麵', '拉麵', '義大利麵', '白米', '糙米', '麥片', '燕麥', '罐頭', '鮪魚罐', '脆瓜', '肉鬆', '魚鬆', '茶包', '咖啡豆', '濾掛', '零食'],
    isFood: true,
    category: 'snacks',
    zoneKind: 'pantry',
    days: 90,
    icon: 'snack',
  },
];

// Brand & marketing prefixes to strip so fallback text badges show the real food noun
const STRIP_PREFIXES = [
  '好市多', '科克蘭', '義美', '光泉', '瑞穗', '林鳳營', '統一', '味全', '桂冠', '奇美', '福樂', '愛之味', '全聯', '家樂福',
  '美國', '澳洲', '日本', '韓國', '台灣', '智利', '紐西蘭', '挪威', '西班牙', '法式', '日式', '台式', '韓式',
  '有機', '特選', '頂級', '嚴選', '小農', '人道飼養', '非基改', '無調味', '無糖', '低脂', '全脂', '新鮮', '手作', '進口', '精選', '冷凍', '大湖', '高山', '屏東',
];

export function extractCoreBadgeText(name: string): string {
  let clean = name
    .replace(/（.*?）|\(.*?\)/g, '')
    .replace(/\d+\s*(ml|l|g|kg|入|包|盒|瓶|罐|袋|顆|條|捲|片|份|組)/gi, '')
    .replace(/[^\u4e00-\u9fa5a-zA-Z]/g, '');

  for (const prefix of STRIP_PREFIXES) {
    if (clean.startsWith(prefix) && clean.length > prefix.length) {
      clean = clean.slice(prefix.length);
    }
  }
  if (!clean) return name.trim().slice(0, 2) || '食';
  // Prefer last 2 chars of Chinese noun (e.g. "嫩肩里肌" -> "里肌", "無骨牛小排" -> "小排", "梅子" -> "梅子")
  if (/^[\u4e00-\u9fa5]+$/.test(clean)) {
    return clean.length <= 2 ? clean : clean.slice(-2);
  }
  return clean.slice(0, 2).toUpperCase();
}

export function matchItemSmart(name: string): SmartMatchResult {
  const lower = name.trim().toLowerCase();
  const coreBadgeText = extractCoreBadgeText(name);

  if (!lower) {
    return {
      isFood: true,
      category: 'fresh',
      zoneKind: 'fridge',
      suggestedDays: 7,
      coreBadgeText: '食',
    };
  }

  // Vacuum-packed or bulk Costco meat tends to go freezer/long-term if marked 真空 or 冷凍
  for (const rule of KEYWORD_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      let zoneKind = rule.zoneKind;
      let days = rule.days;
      if (lower.includes('酪梨')) {
        return { isFood: true, category: 'fresh', zoneKind: 'produce', suggestedDays: 4, icon: 'avocado', coreBadgeText, matchedRule: '水果（酪梨）' };
      }
      if (rule.label === '生鮮肉品海鮮' && (lower.includes('真空') || lower.includes('大包裝'))) {
        zoneKind = 'freezer';
        days = 45;
      }
      return {
        isFood: rule.isFood,
        category: rule.category,
        zoneKind,
        suggestedDays: days,
        icon: rule.icon,
        coreBadgeText,
        matchedRule: rule.label,
      };
    }
  }

  // Unknown item fallback: clean text badge (no generic cardboard box!)
  return {
    isFood: true,
    category: 'fresh',
    zoneKind: 'fridge',
    suggestedDays: 7,
    coreBadgeText,
  };
}

export function pickZoneIdByKind(zones: StorageZone[], kind: StorageZone['kind']): string {
  return zones.find((z) => z.kind === kind)?.id || zones[0]?.id || 'z-fridge';
}

// Taiwan kitchen synonym groups for smarter fridge & price search
const SYNONYM_GROUPS: string[][] = [
  ['牛奶', '鮮乳', '鮮奶', '牛乳', '乳'],
  ['青菜', '蔬菜', '葉菜', '高麗菜', '青江菜', '菠菜', '空心菜', '花椰菜', '小白菜'],
  ['肉', '牛排', '牛小排', '牛肉', '里肌', '豬肉', '五花', '梅花', '雞胸', '雞腿', '雞肉'],
  ['魚', '海鮮', '鮭魚', '鯛魚', '鯖魚', '蝦', '干貝', '蛤蜊', '花枝'],
  ['水果', '草莓', '藍莓', '酪梨', '蘋果', '香蕉', '奇異果', '葡萄', '橘子', '蓮霧'],
  ['蛋', '雞蛋', '土雞蛋', '洗選蛋', '皮蛋', '鴨蛋'],
  ['水餃', '餃子', '鍋貼', '包子', '饅頭', '湯圓'],
  ['豆腐', '豆干', '豆包', '豆皮', '豆漿'],
  ['衛生紙', '紙巾', '面紙', '抽取'],
  ['零食', '堅果', '餅乾', '洋芋片', '巧克力', '海苔'],
  ['麵包', '吐司', '貝果', '可頌', '餐包'],
];

export function smartSearchMatch(targetText: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const target = targetText.toLowerCase();
  if (target.includes(q)) return true;

  // Check if query belongs to any synonym group and target contains a sibling term
  for (const group of SYNONYM_GROUPS) {
    if (group.some((term) => term.includes(q) || q.includes(term))) {
      if (group.some((term) => target.includes(term))) {
        return true;
      }
    }
  }
  return false;
}
