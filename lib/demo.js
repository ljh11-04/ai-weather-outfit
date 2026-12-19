// 示例模式：没有配置任何模型密钥时使用，用本地规则生成可看的样板，界面上会明确标注
export function demoPlan(w, prefs) {
  const t = w.feelsLikeC;
  const rainy = w.today.chanceOfRain >= 40;
  const snowy = w.today.chanceOfSnow >= 40;
  const windy = w.windKmph >= 20;
  const strongUv = w.uvIndex >= 6;

  let band;
  if (t <= -5) band = 'deepcold';
  else if (t <= 5) band = 'cold';
  else if (t <= 12) band = 'cool';
  else if (t <= 18) band = 'mild';
  else if (t <= 25) band = 'comfort';
  else if (t <= 30) band = 'warm';
  else band = 'hot';

  const base = {
    deepcold: {
      top: '德绒打底衫 + 羊毛混纺针织衫',
      bottom: '加绒直筒长裤',
      coat: '长款羽绒服（充绒 150g 以上）',
      shoes: '加绒短靴，配羊毛袜',
      acc: '围巾、针织帽、手套',
    },
    cold: {
      top: '薄款保暖内衣 + 中厚针织衫',
      bottom: '直筒长裤（内可加薄秋裤）',
      coat: '中长羽绒服或羊绒大衣',
      shoes: '皮靴或厚底运动鞋',
      acc: '围巾、薄手套',
    },
    cool: {
      top: '长袖打底 + 卫衣或薄毛衣',
      bottom: '直筒牛仔裤或工装裤',
      coat: '风衣、夹克或薄棉服',
      shoes: '运动鞋或短靴',
      acc: '可选围巾，备一件薄内搭',
    },
    mild: {
      top: '长袖 T 恤或薄针织',
      bottom: '休闲长裤',
      coat: '薄外套、开衫，早晚穿脱',
      shoes: '帆布鞋、运动鞋',
      acc: '斜挎包、手表',
    },
    comfort: {
      top: '短袖或轻薄长袖衬衫',
      bottom: '休闲裤或及膝裙',
      coat: '可不带外套，备一件薄开衫应对室内空调',
      shoes: '透气运动鞋',
      acc: '棒球帽、墨镜',
    },
    warm: {
      top: '速干短袖或亚麻衬衫',
      bottom: '短裤或轻薄阔腿裤',
      coat: '不需要外套，室内备薄防晒衣',
      shoes: '透气凉鞋或网面运动鞋',
      acc: '遮阳帽、防晒霜',
    },
    hot: {
      top: '速干短袖，浅色为佳',
      bottom: '轻薄短裤或透气长裙',
      coat: '不需要外套，随身带防晒衣',
      shoes: '凉鞋或透气跑鞋',
      acc: '遮阳帽、墨镜、补涂防晒',
    },
  }[band];

  const rainNote = rainy ? '今天降雨概率较高，外层选带防水涂层或备一把折叠伞。' : '';
  const snowNote = snowy ? '有降雪概率，鞋底选防滑纹路，裤脚别拖地。' : '';
  const windNote = windy ? `风力 ${w.windKmph}km/h，外套选收口或带帽款，避免衣摆被吹开。` : '';
  const uvNote = strongUv ? `紫外线指数 ${w.uvIndex}，别省帽子或防晒。` : '';
  const gap = `${w.today.minC}~${w.today.maxC}℃，早晚温差 ${w.today.maxC - w.today.minC}℃`;

  const lines = [];
  lines.push(`（示例模式：未配置模型密钥，以下为本地规则生成的样板，不是模型输出）`);
  lines.push('');
  lines.push(`第1套｜稳妥通勤`);
  lines.push(`- 上装：${base.top}`);
  lines.push(`- 下装：${base.bottom}`);
  lines.push(`- 外套：${base.coat}`);
  lines.push(`- 鞋：${base.shoes}`);
  lines.push(`- 配饰：${base.acc}`);
  lines.push(`- 为什么这样搭：体感 ${t}℃，${gap}，这身按最低温配的，白天偏热时脱掉外套就够。${rainNote}`);
  lines.push('');
  lines.push(`第2套｜室内外切换`);
  lines.push(`- 上装：${base.top}（改为开衫或拉链款，热了能单穿）`);
  lines.push(`- 下装：${base.bottom}（选有弹性的面料，久坐不勒）`);
  lines.push(`- 外套：${band === 'comfort' || band === 'warm' || band === 'hot' ? '薄防晒衣一件，压包里' : '薄羽绒内胆 + 轻薄外层，两件比一件厚的更好调'}`);
  lines.push(`- 鞋：${rainy || snowy ? '防水运动鞋' : '轻便运动鞋，走得多也不累'}`);
  lines.push(`- 配饰：${base.acc} + 一个能装下外套的托特包`);
  lines.push(`- 为什么这样搭：教室和室外温差大，三层穿法随时增减，比一件厚衣服好调。${windNote}`);
  lines.push('');
  lines.push(`第3套｜${prefs?.occasion || '上课通勤'}专项`);
  lines.push(`- 上装：${base.top}`);
  lines.push(`- 下装：${base.bottom}（换深色，${rainy || snowy ? '不怕溅水' : '更耐脏'}）`);
  lines.push(`- 外套：${band === 'comfort' || band === 'warm' || band === 'hot' ? '不穿外套，改带一件薄衬衫挡空调风' : base.coat}`);
  lines.push(`- 鞋：${rainy || snowy ? '防水鞋或短靴' : '短靴或深色运动鞋'}`);
  lines.push(`- 配饰：${base.acc}`);
  lines.push(`- 为什么这样搭：${prefs?.style || '简约'}取向，颜色控制在三色内，${rainy ? '雨天不想洗鞋就选防水款。' : '早上不用想搭配，直接穿。'}${snowNote}${uvNote}`);

  return lines.join('\n');
}
