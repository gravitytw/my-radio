// Programme schedule info (v5.1): built-in schedules for known stations,
// matched by stream id or station name so user-added stations auto-match too.
const PROGRAMME_DB = {"ilike":[{"days":[1,2,3,4,5],"start":"00:00","end":"01:00","program":"宅爾摩斯的萬事屋","host":"徵信社阿宅-謝智博","desc":"深夜談話，分享社會百態與人生百憂。","photo":""},{"days":[1,2,3,4,5],"start":"01:00","end":"02:00","program":"為愛健康Go","host":"NICO","desc":"健康生活資訊節目。","photo":""},{"days":[1,2,3,4,5],"start":"02:00","end":"03:00","program":"趙少康時間(重播)","host":"趙少康","desc":"時事評論節目重播。","photo":""},{"days":[1,2,3,4,5],"start":"03:00","end":"05:00","program":"音樂放不完","host":"","desc":"跨越時空的經典好歌連播。","photo":""},{"days":[1,2,3,4,5],"start":"05:00","end":"06:00","program":"為愛健康Go","host":"NICO","desc":"健康生活資訊節目。","photo":""},{"days":[1,2,3,4,5],"start":"06:00","end":"07:00","program":"早安Easy Go","host":"羅娟","desc":"晨間新聞、氣象與輕鬆樂曲。","photo":""},{"days":[1,2,3,4,5],"start":"07:00","end":"09:00","program":"蘭萱時間","host":"蘭萱","desc":"晨間時事與人物專訪。","photo":""},{"days":[1,2,3,4,5],"start":"09:00","end":"10:00","program":"趙少康時間","host":"趙少康","desc":"時事評論與專訪。","photo":""},{"days":[1,2,3,4,5],"start":"10:00","end":"11:00","program":"幸福好時光","host":"吳淡如","desc":"職場理財、勵志與生活話題專訪。","photo":""},{"days":[1,2,3,4,5],"start":"11:00","end":"12:00","program":"超級美食家","host":"王瑞瑤","desc":"美食與飲食文化分享。","photo":""},{"days":[1,2,3,4,5],"start":"12:00","end":"13:00","program":"美的世界","host":"于美人","desc":"生活、時事與人物訪談。","photo":""},{"days":[1,2,3,4,5],"start":"13:00","end":"15:00","program":"理財生活通","host":"夏韻芬","desc":"台股基金、保險、房市與職場理財。","photo":""},{"days":[1,2,3,4,5],"start":"15:00","end":"16:00","program":"綺麗世界","host":"李秀媛","desc":"生活美學與女性話題。","photo":""},{"days":[1,2,3,4,5],"start":"16:00","end":"17:00","program":"聽醫生的話","host":"吳若權、李雅媛","desc":"醫療健康知識與醫師專訪。","photo":""},{"days":[1,2,3,4],"start":"17:00","end":"18:00","program":"文茜的異想世界","host":"陳文茜","desc":"國際新聞分析與菁英人物故事。","photo":""},{"days":[5],"start":"17:00","end":"19:00","program":"范瑞杰的異想世界","host":"范瑞杰","desc":"國際視野與生活議題談話。","photo":""},{"days":[1,2,3,4],"start":"18:00","end":"19:00","program":"欸！我說到哪裡了？","host":"王偉忠","desc":"人物專訪與生活故事閒聊。","photo":""},{"days":[1,2],"start":"19:00","end":"20:00","program":"瓏賀哩共","host":"賀瓏","desc":"時事與社會議題輕鬆談。","photo":""},{"days":[3],"start":"19:00","end":"20:00","program":"法律新觀點","host":"無糖律師","desc":"法律知識與案例解析（新聞網重播）。","photo":""},{"days":[4,5],"start":"19:00","end":"20:00","program":"歡歡嘻嘻來到這","host":"美麗本人","desc":"娛樂話題與來賓訪談。","photo":""},{"days":[1,2,3,4,5],"start":"20:00","end":"20:05","program":"流行新推薦","host":"","desc":"本週流行新歌推薦。","photo":""},{"days":[1,2,3,4,5],"start":"20:05","end":"22:00","program":"娛樂E世代","host":"吳建恆","desc":"華語日韓流行音樂與歌手專訪。","photo":""},{"days":[0,1,2,3,4,5,6],"start":"22:00","end":"00:00","program":"Midnight You and Me","host":"豆子","desc":"深夜點播與聽眾心事陪伴（週末重播）。","photo":""},{"days":[6],"start":"00:00","end":"01:00","program":"今生相約","host":"","desc":"深夜陪伴節目。","photo":""},{"days":[0,6],"start":"01:00","end":"06:00","program":"音樂放不完","host":"","desc":"經典好歌連播。","photo":""},{"days":[0,6],"start":"06:00","end":"07:00","program":"音樂聽光光(重播)","host":"左光平","desc":"音樂專題與歌手訪談重播。","photo":""},{"days":[0,6],"start":"07:00","end":"08:00","program":"文茜的異想世界(重播)","host":"陳文茜","desc":"國際新聞分析重播。","photo":""},{"days":[0,6],"start":"08:00","end":"09:00","program":"聽醫生的話(重播)","host":"吳若權、李雅媛","desc":"醫療健康節目重播。","photo":""},{"days":[6],"start":"09:00","end":"10:00","program":"東洋西洋金曲榜","host":"端端","desc":"東洋與西洋金曲排行。","photo":""},{"days":[6],"start":"10:00","end":"11:00","program":"華語金曲榜","host":"端端","desc":"華語金曲排行。","photo":""},{"days":[0,6],"start":"11:00","end":"12:00","program":"蔣公廚房","host":"蔣偉文","desc":"料理與飲食生活分享。","photo":""},{"days":[0,6],"start":"12:00","end":"13:00","program":"Star DJ","host":"","desc":"歌手擔任DJ分享歌單。","photo":""},{"days":[0,6],"start":"13:00","end":"15:00","program":"週末生活通","host":"趙婷","desc":"週末生活資訊與訪談。","photo":""},{"days":[6],"start":"15:00","end":"16:00","program":"藝文Fun輕鬆","host":"陳怡蓁","desc":"藝文活動與文化話題。","photo":""},{"days":[6],"start":"16:00","end":"17:00","program":"孜孜線上聽","host":"","desc":"線上學習與教育話題。","photo":""},{"days":[6],"start":"17:00","end":"19:00","program":"就是愛潮樂","host":"劉祿存","desc":"潮流音樂分享。","photo":""},{"days":[6],"start":"19:00","end":"22:00","program":"音樂聽光光","host":"左光平","desc":"音樂專題、歌手訪談與歌單分享。","photo":""},{"days":[0],"start":"00:00","end":"01:00","program":"今生相約","host":"","desc":"深夜陪伴節目。","photo":""},{"days":[0],"start":"09:00","end":"10:00","program":"週日快樂時光","host":"","desc":"週日晨間輕鬆節目。","photo":""},{"days":[0],"start":"10:00","end":"11:00","program":"技職教育躍龍門","host":"","desc":"技職教育資訊與故事。","photo":""},{"days":[0],"start":"15:00","end":"17:00","program":"范瑞杰的異想世界(重播)","host":"范瑞杰","desc":"談話節目重播。","photo":""},{"days":[0],"start":"17:00","end":"19:00","program":"就是愛潮樂","host":"廖允杰","desc":"潮流音樂分享。","photo":""},{"days":[0],"start":"19:00","end":"20:00","program":"東洋西洋金曲榜(重播)","host":"端端","desc":"金曲排行重播。","photo":""},{"days":[0],"start":"20:00","end":"21:00","program":"華語金曲榜(重播)","host":"端端","desc":"華語金曲排行重播。","photo":""},{"days":[0],"start":"21:00","end":"22:00","program":"Star DJ(重播)","host":"","desc":"歌手DJ節目重播。","photo":""}],"news":[{"days":[1,2,3,4,5],"start":"06:00","end":"06:20","program":"早安新聞","host":"張慶玲","desc":"清晨重點新聞與讀報。","photo":""},{"days":[1,2,3,4,5],"start":"07:00","end":"08:00","program":"中廣早報新聞（葉蓉早報）","host":"謝葉蓉","desc":"晨間新聞讀報與時事整理。","photo":""},{"days":[1,2,3,4,5],"start":"08:05","end":"09:00","program":"千秋萬事","host":"王淺秋","desc":"時事評論與來賓專訪。","photo":""},{"days":[1,2,3,4,5],"start":"09:05","end":"10:00","program":"千秋萬事｜你我生活財經室","host":"王淺秋","desc":"生活與財經議題討論。","photo":""},{"days":[1,2,3,4,5],"start":"10:05","end":"11:00","program":"中廣論壇","host":"","desc":"時事論壇與專家評論（週三尹乃菁、週四楊智伃主持）。","photo":""},{"days":[1,2,3,4],"start":"11:05","end":"12:00","program":"聽醫生的話(重播)","host":"","desc":"醫療健康節目重播。","photo":""},{"days":[5],"start":"11:05","end":"12:00","program":"聽醫生的話－健康SAY YES","host":"潘懷宗、黃巧妮","desc":"健康知識與醫師訪談。","photo":""},{"days":[1,2,3,4,5],"start":"12:00","end":"13:00","program":"午間新聞","host":"劉馥瑜","desc":"午間重點新聞。","photo":""},{"days":[1],"start":"16:05","end":"17:00","program":"聽醫生的話","host":"吳若權","desc":"醫療健康知識與醫師專訪（與流行網聯播）。","photo":""},{"days":[2,3,4,5],"start":"16:05","end":"17:00","program":"聽醫生的話","host":"李雅媛","desc":"醫療健康知識與醫師專訪（與流行網聯播）。","photo":""},{"days":[1,2,3,4],"start":"17:00","end":"18:00","program":"17追新聞","host":"張柏仲","desc":"傍晚重點新聞追蹤。","photo":""},{"days":[5],"start":"17:05","end":"18:00","program":"謝逸庭律師會客室","host":"謝逸庭","desc":"法律議題與案例解析。","photo":""},{"days":[1,2,3,4,5],"start":"18:00","end":"19:00","program":"中廣新聞宴","host":"黃麗鳳","desc":"晚間一小時新聞總整理。","photo":""},{"days":[6],"start":"12:05","end":"13:00","program":"電一下就上影","host":"曾武清","desc":"影視娛樂話題。","photo":""}],"music":[{"days":[1,2,3,4,5],"start":"00:00","end":"07:00","program":"音樂放不完","host":"","desc":"唱比說好聽，經典好歌連播。","photo":""},{"days":[1,2,3,4,5],"start":"07:00","end":"08:00","program":"中廣早報新聞","host":"謝葉蓉","desc":"聯播新聞網晨間新聞。","photo":""},{"days":[1,2,3,4,5],"start":"08:00","end":"20:00","program":"音樂放不完","host":"","desc":"唱比說好聽，經典好歌連播（整點聯播5分鐘新聞）。","photo":""},{"days":[0,1,2,3,4,5,6],"start":"20:00","end":"21:00","program":"Star DJ","host":"","desc":"歌手擔任DJ分享歌單。","photo":""},{"days":[1,2,3,4,5],"start":"21:00","end":"22:00","program":"音樂放不完","host":"","desc":"經典好歌連播。","photo":""},{"days":[1,2,3,4,5],"start":"22:00","end":"00:00","program":"匯流i古典","host":"","desc":"新匯流藝術講堂古典音樂專題與台灣古典風情。","photo":""},{"days":[0,6],"start":"00:00","end":"20:00","program":"音樂放不完","host":"","desc":"經典好歌連播。","photo":""},{"days":[0,6],"start":"21:00","end":"00:00","program":"音樂放不完","host":"","desc":"經典好歌連播。","photo":""}],"ufo":[{"days":[1,2,3,4,5],"start":"00:00","end":"02:00","program":"夜光家族（重播）","host":"光禹","desc":"深夜重播夜光家族，陪伴聽眾入夜。","photo":""},{"days":[1,2,3,4,5],"start":"02:00","end":"06:00","program":"星光燦爛","host":"飛碟小子","desc":"深夜音樂時段。","photo":""},{"days":[1,2,3,4,5],"start":"06:00","end":"06:30","program":"藍色時光機","host":"AI 小飛","desc":"清晨音樂與資訊時段。","photo":""},{"days":[1,2,3,4,5],"start":"06:30","end":"07:00","program":"漲停逸族","host":"謝逸文、Jeko","desc":"晨間財經資訊節目。","photo":""},{"days":[1,2,3,4,5],"start":"07:00","end":"09:00","program":"飛碟早餐","host":"唐湘龍","desc":"晨間時事評論與專訪。","photo":""},{"days":[1,2,3,4,5],"start":"09:00","end":"11:00","program":"生活同樂會","host":"蕭彤雯","desc":"生活資訊與人物專訪。","photo":""},{"days":[1,2,3,4,5],"start":"11:00","end":"13:00","program":"飛碟午餐","host":"董智森","desc":"午間時事評論與專訪。","photo":""},{"days":[1,2,3,4,5],"start":"13:00","end":"15:00","program":"飛碟有一點","host":"歐馬克、瑪麗","desc":"午後輕鬆談話與音樂。","photo":""},{"days":[1,2,3,4,5],"start":"15:00","end":"16:00","program":"股市蔡因斯坦／股市漲先機","host":"","desc":"下午股市財經分析。","photo":""},{"days":[1,2,3,4,5],"start":"16:00","end":"17:00","program":"財經關鍵晚報","host":"","desc":"傍晚財經資訊節目。","photo":""},{"days":[1,2,3,4,5],"start":"17:00","end":"18:00","program":"陶色新聞","host":"陶晶瑩","desc":"娛樂與時事話題談話。","photo":""},{"days":[1,2,3,4,5],"start":"18:00","end":"19:00","program":"飛碟晚餐","host":"王淺秋","desc":"晚間時事評論與專訪。","photo":""},{"days":[1,2,3,4,5],"start":"19:00","end":"21:00","program":"夜光家族","host":"光禹","desc":"晚間陪伴談話與人物專訪。","photo":""},{"days":[1,2,3],"start":"21:00","end":"22:00","program":"精油女王香談室","host":"","desc":"晚間生活談話節目。","photo":""},{"days":[4,5],"start":"21:00","end":"22:00","program":"青春永遠不會老","host":"朱衛茵","desc":"晚間生活談話節目。","photo":""},{"days":[1,2,3,4,5],"start":"22:00","end":"23:00","program":"與幸福有約","host":"","desc":"夜間談話節目。","photo":""},{"days":[1,2,3,4,5],"start":"23:00","end":"00:00","program":"現在什麼都可以","host":"Johnny","desc":"深夜談話節目。","photo":""},{"days":[6],"start":"00:00","end":"06:00","program":"星空飛行","host":"","desc":"週六深夜音樂時段。","photo":""},{"days":[6],"start":"06:00","end":"09:00","program":"周末飛碟早餐","host":"Melody","desc":"週末晨間節目。","photo":""},{"days":[6],"start":"09:00","end":"11:00","program":"飛碟活力聽","host":"阿丹","desc":"週六上午音樂與資訊。","photo":""},{"days":[6],"start":"11:00","end":"12:00","program":"奇蹟幫幫忙","host":"唐玉書","desc":"週六上午節目。","photo":""},{"days":[6],"start":"12:00","end":"16:00","program":"飛一般的周末","host":"","desc":"週六下午音樂節目。","photo":""},{"days":[6],"start":"16:00","end":"17:00","program":"財經關鍵晚報（重播）","host":"","desc":"財經資訊重播。","photo":""},{"days":[6],"start":"17:00","end":"18:00","program":"UFO STAR聊天室","host":"","desc":"藝人聊天專訪。","photo":""},{"days":[6],"start":"18:00","end":"21:00","program":"音樂自言自語","host":"","desc":"週六晚間音樂節目。","photo":""},{"days":[6],"start":"21:00","end":"00:00","program":"飛碟樂夜秀","host":"ET 伊踢","desc":"週六夜間音樂節目。","photo":""},{"days":[0],"start":"00:00","end":"06:00","program":"星空飛行","host":"","desc":"週日深夜音樂時段。","photo":""},{"days":[0],"start":"06:00","end":"11:00","program":"飛碟活力早餐","host":"小U","desc":"週日上午節目。","photo":""},{"days":[0],"start":"11:00","end":"12:00","program":"SUPER 夢想家","host":"Alven","desc":"週日上午節目。","photo":""},{"days":[0],"start":"12:00","end":"14:00","program":"青春正飛揚","host":"小春","desc":"週日午間節目。","photo":""},{"days":[0],"start":"14:00","end":"16:00","program":"幽浮勁碟排行榜（週日旗艦版）","host":"","desc":"流行音樂排行榜。","photo":""},{"days":[0],"start":"16:00","end":"17:00","program":"馬克說書","host":"馬克","desc":"說書分享節目。","photo":""},{"days":[0],"start":"17:00","end":"18:00","program":"馬克信箱","host":"馬克、瑪麗","desc":"聽眾來信談話。","photo":""},{"days":[0],"start":"18:00","end":"19:00","program":"飛碟有玩沒完","host":"woho","desc":"週日晚間節目。","photo":""},{"days":[0],"start":"19:00","end":"22:00","program":"大師談知識","host":"","desc":"知識談話節目。","photo":""},{"days":[0],"start":"22:00","end":"00:00","program":"飛碟樂夜秀","host":"ET 伊踢","desc":"週日夜間音樂節目。","photo":""}],"mradio":[{"days":[1],"start":"00:00","end":"01:00","program":"關不掉的收音機","host":"","desc":"深夜音樂陪伴。","photo":""},{"days":[1],"start":"01:00","end":"02:00","program":"你我之間（重播）","host":"李文齡","desc":"人物談話重播。","photo":""},{"days":[1],"start":"02:00","end":"03:00","program":"減藥的說（重播）","host":"胡廷岳","desc":"健康用藥資訊。","photo":""},{"days":[1],"start":"03:00","end":"05:00","program":"郝聲音（重播）","host":"郝旭烈","desc":"談話節目重播。","photo":""},{"days":[1],"start":"05:00","end":"06:00","program":"關不掉的收音機","host":"","desc":"清晨音樂陪伴。","photo":""},{"days":[2,3,4,5],"start":"00:00","end":"01:00","program":"關不掉的收音機","host":"","desc":"深夜音樂陪伴。","photo":""},{"days":[2,3,4,5],"start":"01:00","end":"03:00","program":"早安雙響炮（重播）","host":"天祐、佳倩","desc":"晨間節目重播。","photo":""},{"days":[2,3,4,5],"start":"03:00","end":"04:00","program":"晚安168（重播）","host":"小潘、寶拉","desc":"傍晚節目重播。","photo":""},{"days":[2,3,4,5],"start":"04:00","end":"06:00","program":"關不掉的收音機","host":"","desc":"清晨音樂陪伴。","photo":""},{"days":[1,2,3,4,5],"start":"06:00","end":"07:00","program":"早安EasyGo","host":"羅娟","desc":"晨間音樂與資訊。","photo":""},{"days":[1,2,3,4,5],"start":"07:00","end":"09:00","program":"早安雙響炮","host":"天祐、佳倩","desc":"晨間新聞、路況與生活資訊。","photo":""},{"days":[1,2,3,4,5],"start":"09:00","end":"11:00","program":"生活AGOGO","host":"林菲","desc":"在地生活資訊與談話。","photo":""},{"days":[1,2,3,4,5],"start":"11:00","end":"13:00","program":"午安生活","host":"1誌","desc":"午間生活談話。","photo":""},{"days":[1,2,3,4,5],"start":"13:00","end":"15:00","program":"哈啦久一點","host":"婕鈴","desc":"午後輕鬆談話。","photo":""},{"days":[1,2,3,4,5],"start":"15:00","end":"17:00","program":"音樂多一點","host":"胖胖","desc":"午後音樂節目。","photo":""},{"days":[1,2,3,4,5],"start":"17:00","end":"18:00","program":"晚安168","host":"小潘、寶拉","desc":"下班時段新聞路況與音樂。","photo":""},{"days":[1,2,3,4,5],"start":"18:00","end":"20:00","program":"音樂脫殼秀","host":"Woody","desc":"晚間音樂節目。","photo":""},{"days":[1,2,3,4,5],"start":"20:00","end":"21:00","program":"全國FUN輕鬆","host":"Roman、陳建國","desc":"晚間輕鬆談話。","photo":""},{"days":[1,2,3,4,5],"start":"21:00","end":"21:30","program":"股市A指標","host":"陳彥蓉/Amy","desc":"股市財經資訊。","photo":""},{"days":[1,2,3,4,5],"start":"21:30","end":"00:00","program":"關不掉的收音機","host":"","desc":"夜間音樂陪伴。","photo":""},{"days":[6],"start":"00:00","end":"01:00","program":"音樂遊樂場","host":"","desc":"深夜音樂節目。","photo":""},{"days":[6],"start":"01:00","end":"03:00","program":"早安雙響炮（重播）","host":"天祐、佳倩","desc":"晨間節目重播。","photo":""},{"days":[6],"start":"03:00","end":"04:00","program":"晚安168（重播）","host":"小潘、寶拉","desc":"傍晚節目重播。","photo":""},{"days":[6],"start":"04:00","end":"06:00","program":"音樂遊樂場","host":"","desc":"清晨音樂節目。","photo":""},{"days":[6],"start":"06:00","end":"07:00","program":"早安EasyGo","host":"羅娟","desc":"晨間音樂與資訊。","photo":""},{"days":[6],"start":"07:00","end":"08:00","program":"查理的創業化合物","host":"Charlie 黃程郁","desc":"創業主題談話。","photo":""},{"days":[6],"start":"08:00","end":"09:00","program":"文森說書／電競新視界（隔週）","host":"文森、林子堯","desc":"說書與電競主題隔週播出。","photo":""},{"days":[6],"start":"09:00","end":"10:00","program":"KPOP娛樂室","host":"脆西、阿尼","desc":"韓國流行娛樂與音樂。","photo":""},{"days":[6],"start":"10:00","end":"11:00","program":"輔大之聲X糖餅年糕鍋","host":"Mochi & Kimchi","desc":"校園與生活主題節目。","photo":""},{"days":[6],"start":"11:00","end":"12:00","program":"全國一起聽","host":"Joanna","desc":"週六午間音樂節目。","photo":""},{"days":[6],"start":"12:00","end":"13:00","program":"豐食光","host":"曾郡秋、林敬富","desc":"飲食生活主題。","photo":""},{"days":[6],"start":"13:00","end":"15:00","program":"郝聲音","host":"郝旭烈","desc":"週六下午談話節目。","photo":""},{"days":[6],"start":"15:00","end":"16:00","program":"親子不爆走","host":"Amy","desc":"親子教養主題。","photo":""},{"days":[6],"start":"16:00","end":"17:00","program":"韭菜畢業班","host":"叔叔","desc":"理財主題談話。","photo":""},{"days":[6],"start":"17:00","end":"18:00","program":"減藥的說","host":"胡廷岳","desc":"健康用藥資訊。","photo":""},{"days":[6],"start":"18:00","end":"19:00","program":"誰來買單","host":"蘇兄","desc":"美食房產等生活資訊專訪。","photo":""},{"days":[6],"start":"19:00","end":"20:00","program":"時光隧道","host":"余光","desc":"懷舊音樂節目。","photo":""},{"days":[6],"start":"20:00","end":"21:00","program":"音樂遊樂場","host":"","desc":"晚間音樂節目。","photo":""},{"days":[6],"start":"21:00","end":"22:00","program":"GG私密答","host":"小畢、大成","desc":"晚間談話節目。","photo":""},{"days":[6],"start":"22:00","end":"00:00","program":"音樂遊樂場","host":"","desc":"夜間音樂節目。","photo":""},{"days":[0],"start":"00:00","end":"01:00","program":"音樂遊樂場","host":"","desc":"深夜音樂節目。","photo":""},{"days":[0],"start":"01:00","end":"02:00","program":"KPOP娛樂室（重播）","host":"脆西、阿尼","desc":"韓國流行娛樂重播。","photo":""},{"days":[0],"start":"02:00","end":"03:00","program":"文森說書／電競新視界（隔週重播）","host":"文森、林子堯","desc":"說書與電競主題重播。","photo":""},{"days":[0],"start":"03:00","end":"05:00","program":"郝聲音（重播）","host":"郝旭烈","desc":"談話節目重播。","photo":""},{"days":[0],"start":"05:00","end":"06:00","program":"音樂遊樂場","host":"","desc":"清晨音樂節目。","photo":""},{"days":[0],"start":"06:00","end":"07:00","program":"AI Meaningful","host":"","desc":"AI雙人主播談天節目。","photo":""},{"days":[0],"start":"07:00","end":"08:00","program":"人間饗宴","host":"佛光山如是我聞","desc":"宗教心靈節目。","photo":""},{"days":[0],"start":"08:00","end":"09:00","program":"悠遊人間","host":"吳鴻明","desc":"週日上午談話節目。","photo":""},{"days":[0],"start":"09:00","end":"10:00","program":"健康加油讚","host":"阿風、lulu、Nico、支藝樺","desc":"健康生活主題。","photo":""},{"days":[0],"start":"10:00","end":"11:00","program":"音樂遊樂場","host":"","desc":"上午音樂節目。","photo":""},{"days":[0],"start":"11:00","end":"12:00","program":"你我之間","host":"李文齡","desc":"人物談話節目。","photo":""},{"days":[0],"start":"12:00","end":"13:00","program":"豐食光","host":"曾郡秋、林敬富","desc":"飲食生活主題。","photo":""},{"days":[0],"start":"13:00","end":"15:00","program":"郝聲音","host":"郝旭烈","desc":"週日下午談話節目。","photo":""},{"days":[0],"start":"15:00","end":"16:00","program":"樂活養成班","host":"阿風、lulu、Nico、支藝樺","desc":"樂活生活主題。","photo":""},{"days":[0],"start":"16:00","end":"17:00","program":"韭菜畢業班","host":"叔叔","desc":"理財主題談話。","photo":""},{"days":[0],"start":"17:00","end":"18:00","program":"減藥的說","host":"胡廷岳","desc":"健康用藥資訊。","photo":""},{"days":[0],"start":"18:00","end":"19:00","program":"誰來買單","host":"蘇兄","desc":"美食房產等生活資訊專訪。","photo":""},{"days":[0],"start":"19:00","end":"20:00","program":"時光隧道","host":"余光","desc":"懷舊音樂節目。","photo":""},{"days":[0],"start":"20:00","end":"21:00","program":"音樂遊樂場","host":"","desc":"晚間音樂節目。","photo":""},{"days":[0],"start":"21:00","end":"22:00","program":"GG私密答","host":"小畢、大成","desc":"晚間談話節目。","photo":""},{"days":[0],"start":"22:00","end":"00:00","program":"音樂遊樂場","host":"","desc":"夜間音樂節目。","photo":""}],"pbs":[{"days":[1,2,3,4,5],"start":"01:00","end":"04:00","program":"今夜最開勳","host":"易勳","desc":"深夜陪伴，音樂、專訪與即時路況。","photo":""},{"days":[1,2,3,4,5],"start":"04:00","end":"07:00","program":"Fun心有警廣","host":"雅玲","desc":"清晨路況、故事與生活資訊陪你上路。","photo":""},{"days":[1,2,3,4,5],"start":"07:00","end":"10:00","program":"Jacky早餐車","host":"Jacky","desc":"晨間路況、治安宣導與生活話題。","photo":""},{"days":[1,2,3,4,5],"start":"10:00","end":"12:30","program":"十點笑咪咪","host":"Amy","desc":"健康、藝文專訪與即時路況。","photo":""},{"days":[0,1,2,3,4,5,6],"start":"12:30","end":"13:00","program":"警廣午間新聞","host":"警廣","desc":"午間重點新聞與路況。","photo":""},{"days":[1,2,3,4,5],"start":"13:00","end":"16:00","program":"微笑多一點","host":"樂樂","desc":"午後音樂、專訪與全國路況。","photo":""},{"days":[1,2,3,4,5],"start":"16:00","end":"18:30","program":"下班有事嗎","host":"士玶","desc":"下班尖峰路況、音樂與專訪。","photo":""},{"days":[0,1,2,3,4,5,6],"start":"18:30","end":"19:00","program":"警廣晚間新聞","host":"警廣","desc":"晚間重點新聞與路況。","photo":""},{"days":[1,2,3,4,5],"start":"19:00","end":"22:00","program":"卡爾愛享樂","host":"卡爾","desc":"晚間音樂與享樂生活話題。","photo":""},{"days":[1,2,3,4,5],"start":"22:00","end":"01:00","program":"尚恩 in the night","host":"尚恩","desc":"深夜音樂與路況陪伴。","photo":""},{"days":[0,6],"start":"01:00","end":"04:00","program":"金夜談心","host":"阿金","desc":"週末深夜談心、音樂與路況。","photo":""},{"days":[0,6],"start":"04:00","end":"07:00","program":"起床遛六去","host":"66","desc":"週末清晨歌曲與即時路況。","photo":""},{"days":[0,6],"start":"07:00","end":"10:00","program":"貞心話大冒險","host":"阿貞","desc":"週末早晨生活與旅遊話題。","photo":""},{"days":[0,6],"start":"10:00","end":"13:00","program":"太陽來了","host":"王晴","desc":"週末上午溫暖資訊與音樂。","photo":""},{"days":[0,6],"start":"13:00","end":"16:00","program":"午後拉地歐","host":"奇拉","desc":"週末午後好音樂與即時路況。","photo":""},{"days":[0,6],"start":"16:00","end":"19:00","program":"週末伸懶腰","host":"Salanya","desc":"週末傍晚輕鬆音樂與路況。","photo":""},{"days":[0,6],"start":"19:00","end":"22:00","program":"週末好欣情","host":"欣伶","desc":"週末夜晚路況、資訊與音樂。","photo":""},{"days":[0,6],"start":"22:00","end":"01:00","program":"PBS微笑換日線","host":"俊孝","desc":"週末深夜音樂、路況與天氣資訊。","photo":""}],"tcs":[{"days":[1,2,3,4,5],"start":"01:00","end":"04:00","program":"今夜最開勳","host":"易勳","desc":"深夜陪伴，音樂、專訪與即時路況。","photo":"https://cdn.radoxo.com/images/station_shows/16c89bfa6416d38bf9d288d562e39f4f.webp"},{"days":[1,2,3,4,5],"start":"04:00","end":"07:00","program":"Fun心有警廣","host":"黃雅玲","desc":"清晨路況、故事與生活資訊。","photo":"https://cdn.radoxo.com/images/station_shows/a18ce7191fa149e27589afc029e24264.webp"},{"days":[1,2,3,4,5],"start":"07:00","end":"10:00","program":"希望列車","host":"鄭晴","desc":"晨間知識、音樂與中部即時路況。","photo":"https://cdn.radoxo.com/images/station_shows/cb3625fe32e962675166b7bace8d78b1.webp"},{"days":[1,2,3,4,5],"start":"10:00","end":"13:00","program":"輕鬆上場","host":"季謙","desc":"上午生活資訊、專訪與路況。","photo":"https://cdn.radoxo.com/images/station_shows/69e3060ea4796a33f259969278760cca.webp"},{"days":[0,1,2,3,4,5,6],"start":"12:30","end":"13:00","program":"警廣午間新聞","host":"警廣","desc":"午間重點新聞與路況。","photo":"https://cdn.radoxo.com/images/station_shows/e5dec8e1bac6bf146637668143246e83.webp"},{"days":[1,2,3,4,5],"start":"13:00","end":"16:00","program":"歡樂午茶","host":"霏霏","desc":"中部路況、警政宣導與在地休閒話題。","photo":"https://cdn.radoxo.com/images/station_shows/085f9b418b1d9420d582acff401cd5e9.webp"},{"days":[1,2,3,4,5],"start":"16:00","end":"18:30","program":"公路家族","host":"沈燕","desc":"下班尖峰即時路況與知性生活資訊。","photo":"https://cdn.radoxo.com/images/station_shows/04b92ce10ebd0aadc1c795c30d9a511f.webp"},{"days":[0,1,2,3,4,5,6],"start":"18:30","end":"19:00","program":"警廣晚間新聞","host":"警廣","desc":"晚間重點新聞與路況。","photo":"https://cdn.radoxo.com/images/station_shows/b61f928127b7848ad35021a5ac48aa1c.webp"},{"days":[1,2,3,4,5],"start":"19:00","end":"22:00","program":"空中奇緣","host":"溫凡","desc":"夜間路況、健康新知與溫暖陪伴。","photo":"https://cdn.radoxo.com/images/station_shows/e373bcb64ac4e9ecde04f0da4e516244.webp"},{"days":[1,2,3,4,5],"start":"22:00","end":"01:00","program":"尚恩 in the night","host":"尚恩","desc":"深夜音樂與路況陪伴。","photo":"https://cdn.radoxo.com/images/station_shows/d8ba55b6dd0131cd00d2ddc2c9792e96.webp"},{"days":[0,6],"start":"01:00","end":"04:00","program":"金夜談心","host":"阿金","desc":"週末深夜談心、音樂與路況。","photo":""},{"days":[0,6],"start":"04:00","end":"07:00","program":"起床遛六去","host":"66","desc":"週末清晨歌曲與即時路況。","photo":""},{"days":[0,6],"start":"07:00","end":"08:00","program":"貞心話大冒險","host":"阿貞","desc":"週末早晨生活與旅遊話題。","photo":""},{"days":[0,6],"start":"08:00","end":"11:00","program":"歡樂音樂SHOW","host":"鄭雯","desc":"週末上午音樂與路況。","photo":""},{"days":[0,6],"start":"11:00","end":"14:00","program":"Makapahay 美好時光","host":"苡醬","desc":"假日路況、原住民文化與族語小單元。","photo":""},{"days":[0,6],"start":"14:00","end":"17:00","program":"順順探索隊","host":"薛芳","desc":"路況、旅行與永續生活探索。","photo":""},{"days":[0,6],"start":"17:00","end":"20:00","program":"路況百老匯","host":"趙翔","desc":"週末傍晚路況與音樂陪伴。","photo":""},{"days":[6],"start":"20:00","end":"22:00","program":"週末好欣情","host":"欣伶","desc":"週六夜晚路況、資訊與音樂。","photo":""},{"days":[0,6],"start":"22:00","end":"01:00","program":"PBS微笑換日線","host":"俊孝","desc":"週末深夜音樂、路況與天氣資訊。","photo":""}]};
const PROGRAMME_MATCH = [
  { key:'ilike', ids:['aw9uqyxy2tzuv'], names:['中廣流行','ilike','i like radio','fm103'] },
  { key:'news', ids:['78fm9wyy2tzuv'], names:['中廣新聞'] },
  { key:'music', ids:['ndk05tyy2tzuv'], names:['中廣音樂','i radio','iradio'] },
  { key:'ufo', ids:['em90w4aeewzuv'], names:['飛碟','ufo'] },
  { key:'mradio', ids:['044q61ha7a0uv'], names:['全國廣播','m-radio','mradio','fm106.1'] },
  { key:'tcs', ids:['stream.pbs.gov.tw/live/tcs'], names:['警廣臺中','警廣台中','臺中分臺','台中分臺'] },
  { key:'pbs', ids:['stream.pbs.gov.tw/live/pbs'], names:['警廣全國','治安交通網','警察廣播'] }
];
let programmeTimer = null;
function programmeKeyFor(st) {
  if (!st) return null;
  const url = (st.url || '').toLowerCase();
  const name = (st.name || '').toLowerCase();
  for (const m of PROGRAMME_MATCH) {
    if (m.ids.some(id => url.includes(id))) return m.key;
  }
  for (const m of PROGRAMME_MATCH) {
    if (m.names.some(n => name.includes(n))) return m.key;
  }
  return null;
}
function currentProgramme(key, now) {
  const list = PROGRAMME_DB[key] || [];
  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();
  let best = null, bestLen = Infinity;
  for (const p of list) {
    const [sh, sm] = p.start.split(':').map(Number);
    const [eh, em] = p.end.split(':').map(Number);
    const s = sh * 60 + sm;
    let e = eh * 60 + em;
    const overnight = e <= s;
    if (overnight) e += 1440;
    const len = e - s;
    // same-day match
    if (p.days.includes(day) && mins >= s && mins < Math.min(e, 1440)) {
      if (len < bestLen) { best = p; bestLen = len; }
    }
    // overnight spill from previous day
    if (overnight && p.days.includes((day + 6) % 7) && mins + 1440 >= s && mins + 1440 < e) {
      if (len < bestLen) { best = p; bestLen = len; }
    }
  }
  return best;
}
function programmeManualMap() {
  try { return JSON.parse(localStorage.getItem('roy_programme_manual') || '{}'); } catch (e) { return {}; }
}
async function editProgrammeManual() {
  const st = stations[currentStationIndex];
  if (!st) { showToast('請先選擇並播放一個電臺', 'warn'); return; }
  const cur = programmeManualMap()[st.url] || {};
  const program = await showPrompt('節目名稱（留空清除手動資訊，恢復自動）', cur.program || '');
  if (program === null) return;
  const map = programmeManualMap();
  if (!program.trim()) { delete map[st.url]; localStorage.setItem('roy_programme_manual', JSON.stringify(map)); updateProgramme(st); showToast('已清除手動節目資訊'); return; }
  const host = await showPrompt('主持人', cur.host || '');
  if (host === null) return;
  const desc = await showPrompt('節目簡述', cur.desc || '');
  if (desc === null) return;
  const photo = await showPrompt('主持人照片網址（可留空）', cur.photo || '');
  if (photo === null) return;
  map[st.url] = { program: program.trim(), host: host.trim(), desc: desc.trim(), photo: photo.trim(), start: '', end: '' };
  localStorage.setItem('roy_programme_manual', JSON.stringify(map));
  updateProgramme(st);
  showToast('節目資訊已儲存');
}
function updateProgramme(st) {
  const panel = document.getElementById('programmePanel');
  if (!panel) return;
  if (!st) {
    document.getElementById('programmeName').textContent = '🎙 節目資訊';
    document.getElementById('programmeMeta').textContent = '選擇電臺後顯示現在節目';
    document.getElementById('programmeDesc').textContent = '';
    document.getElementById('programmeAvatar').textContent = '🎙';
    return;
  }
  const manual = programmeManualMap()[st.url];
  const key = programmeKeyFor(st);
  const now = new Date();
  const auto = key ? currentProgramme(key, now) : null;
  let p = null;
  if (manual && manual.program) p = manual;
  else if (auto) p = Object.assign({}, auto, manual && manual.photo ? { photo: manual.photo } : {});
  else if (manual && manual.photo) p = { program: '節目資訊待補', host: '', desc: '點右邊「✏️ 填寫」可手動輸入節目、主持人與簡述', photo: manual.photo, start: '', end: '' };
  if (!p) {
    document.getElementById('programmePhoto').classList.add('hidden');
    const av = document.getElementById('programmeAvatar');
    av.classList.remove('hidden'); av.textContent = '🎙';
    document.getElementById('programmeName').textContent = '🎙 節目資訊待補';
    document.getElementById('programmeMeta').textContent = '此電臺尚無節目表資料';
    document.getElementById('programmeDesc').textContent = '點右邊「✏️ 填寫」可手動輸入節目、主持人與簡述';
    return;
  }
  const img = document.getElementById('programmePhoto');
  const avatar = document.getElementById('programmeAvatar');
  if (p.photo) {
    img.src = p.photo; img.classList.remove('hidden'); avatar.classList.add('hidden');
    img.onerror = () => { img.classList.add('hidden'); avatar.classList.remove('hidden'); };
  } else {
    img.classList.add('hidden'); avatar.classList.remove('hidden');
    avatar.textContent = (p.host || p.program || '🎙').trim().charAt(0);
  }
  document.getElementById('programmeName').textContent = '🎙 ' + p.program;
  document.getElementById('programmeMeta').textContent =
    (p.host ? '主持人：' + p.host + '　' : '') + (p.start ? p.start + '–' + p.end : '手動填寫');
  document.getElementById('programmeDesc').textContent = p.desc || '';
}
function startProgrammeClock() {
  if (programmeTimer) return;
  programmeTimer = setInterval(() => {
    if (currentStationIndex >= 0 && stations[currentStationIndex]) {
      updateProgramme(stations[currentStationIndex]);
    }
  }, 30000);
}

function uploadProgrammePhoto(input) {
  const st = stations[currentStationIndex];
  const file = input.files && input.files[0];
  input.value = '';
  if (!st) { showToast('請先選擇並播放一個電臺', 'warn'); return; }
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      const map = programmeManualMap();
      const cur = map[st.url] || { program: '', host: '', desc: '' };
      cur.photo = canvas.toDataURL('image/jpeg', 0.85);
      map[st.url] = cur;
      try {
        localStorage.setItem('roy_programme_manual', JSON.stringify(map));
        updateProgramme(st);
        showToast('主持人照片已儲存');
      } catch (e) { showToast('儲存失敗：瀏覽器空間不足', 'warn'); }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}
