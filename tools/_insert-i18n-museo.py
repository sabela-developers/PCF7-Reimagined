# -*- coding: utf-8 -*-
# Inserción del lote i18n de la BASE DE DATOS + MUSEO en public/js/i18n.js.
# Una sola ejecución: verifica duplicados contra T y dentro del lote antes de tocar nada.
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

# Cada fila: clave española + [it, fr, de, pl, ru, ja, zh]
ROWS = [
# ----- atlas / selección de club -----
("Mundo", ["Mondo","Monde","Welt","Świat","Мир","世界","世界"]),
("Europa", ["Europa","Europe","Europa","Europa","Европа","ヨーロッパ","欧洲"]),
("América N.", ["America N.","Amérique N.","Nordamerika","Ameryka Płn.","Сев. Америка","北米","北美"]),
("América S.", ["America S.","Amérique S.","Südamerika","Ameryka Płd.","Юж. Америка","南米","南美"]),
("África", ["Africa","Afrique","Afrika","Afryka","Африка","アフリカ","非洲"]),
("Asia", ["Asia","Asie","Asien","Azja","Азия","アジア","亚洲"]),
("Oceanía", ["Oceania","Océanie","Ozeanien","Oceania","Океания","オセアニア","大洋洲"]),
("Mapa del mundo", ["Mappa del mondo","Carte du monde","Weltkarte","Mapa świata","Карта мира","世界地図","世界地图"]),
("Sin ligas en esta temporada", ["Nessun campionato in questa stagione","Aucun championnat cette saison","Keine Ligen in dieser Saison","Brak lig w tym sezonie","Нет лиг в этом сезоне","このシーズンのリーグなし","该赛季没有联赛"]),
("Elige un país", ["Scegli un paese","Choisis un pays","Wähle ein Land","Wybierz kraj","Выберите страну","国を選んでください","选择国家"]),
("Pulsa un país iluminado del mapa para ver sus clubes en esta temporada.", ["Tocca un paese illuminato sulla mappa per vedere i suoi club in questa stagione.","Touche un pays éclairé de la carte pour voir ses clubs cette saison.","Tippe auf ein erleuchtetes Land der Karte, um seine Vereine in dieser Saison zu sehen.","Dotknij podświetlonego kraju na mapie, aby zobaczyć jego kluby w tym sezonie.","Нажмите на подсвеченную страну на карте, чтобы увидеть её клубы в этом сезоне.","地図で光っている国を押すと、このシーズンのクラブが見られます。","点击地图上高亮的国家，查看该赛季其俱乐部。"]),
("Elegir temporada", ["Scegli la stagione","Choisir la saison","Saison wählen","Wybierz sezon","Выбрать сезон","シーズン選択","选择赛季"]),
("Cargando", ["Caricamento","Chargement","Laden","Ładowanie","Загрузка","読み込み中","加载中"]),
("Cargando datos", ["Caricamento dati","Chargement des données","Daten werden geladen","Ładowanie danych","Загрузка данных","データ読み込み中","正在加载数据"]),
("Datos de ejemplo", ["Dati di esempio","Données d'exemple","Beispieldaten","Przykładowe dane","Примерные данные","サンプルデータ","示例数据"]),
("Datos de ejemplo inventados para probar la pantalla", ["Dati di esempio inventati per provare la schermata","Données d'exemple inventées pour tester l'écran","Erfundene Beispieldaten zum Testen des Bildschirms","Wymyślone przykładowe dane do testowania ekranu","Выдуманные примерные данные для проверки экрана","画面を試すための架空のサンプルデータ","用于测试界面的虚构示例数据"]),
("sí", ["sì","oui","ja","tak","да","はい","是"]),
("no", ["no","non","nein","nie","нет","いいえ","否"]),
# ----- ficha del club -----
("Ficha del club", ["Scheda del club","Fiche du club","Vereinssteckbrief","Karta klubu","Карточка клуба","クラブ情報","俱乐部档案"]),
("identidad · estadio · historia · competición", ["identità · stadio · storia · competizione","identité · stade · histoire · compétition","Identität · Stadion · Geschichte · Wettbewerb","tożsamość · stadion · historia · rozgrywki","идентичность · стадион · история · турнир","アイデンティティ・スタジアム・歴史・大会","身份 · 球场 · 历史 · 赛事"]),
("Ver plantilla", ["Vedi la rosa","Voir l'effectif","Kader ansehen","Zobacz kadrę","Смотреть состав","選手名鑑を見る","查看阵容"]),
("Sala de trofeos", ["Sala trofei","Salle des trophées","Trophäensaal","Sala trofeów","Зал трофеев","トロフィールーム","奖杯陈列室"]),
("espectadores", ["spettatori","spectateurs","Zuschauer","widzów","зрителей","観客","观众"]),
("Fundación", ["Fondazione","Fondation","Gründung","Założenie","Основание","設立","成立"]),
("Dimensiones", ["Dimensioni","Dimensions","Maße","Wymiary","Размеры","サイズ","尺寸"]),
("Nombre", ["Nome","Nom","Name","Nazwa","Название","名前","名称"]),
("Presupuesto", ["Budget","Budget","Budget","Budżet","Бюджет","予算","预算"]),
("Socios", ["Soci","Adhérents","Mitglieder","Członkowie","Члены","会員","会员"]),
("Patrocinador", ["Sponsor","Sponsor","Sponsor","Sponsor","Спонсор","スポンサー","赞助商"]),
("Palmarés", ["Palmares","Palmarès","Erfolge","Osiągnięcia","Достижения","獲得タイトル","荣誉榜"]),
("Imprimir", ["Stampa","Imprimer","Drucken","Drukuj","Печать","印刷","打印"]),
# ----- museo / sala de trofeos -----
("títulos", ["titoli","titres","Titel","tytuły","титулов","タイトル","座冠军"]),
("competiciones", ["competizioni","compétitions","Wettbewerbe","rozgrywki","турниров","大会","项赛事"]),
("internacionales", ["internazionali","internationales","internationale","międzynarodowe","международных","国際大会","国际赛事"]),
("Historial", ["Cronologia","Historique","Historie","Historia","История","履歴","历史记录"]),
("Arrastra o usa la rueda para recorrer la sala · toca una vitrina para acercarte", ["Trascina o usa la rotellina per percorrere la sala · tocca una vetrina per avvicinarti","Fais glisser ou utilise la molette pour parcourir la salle · touche une vitrine pour t'approcher","Ziehen oder Mausrad benutzen, um den Saal zu durchwandern · tippe auf eine Vitrine zum Annähern","Przeciągnij lub użyj kółka, aby przejść po sali · dotknij gabloty, aby się przybliżyć","Тяните или крутите колесо, чтобы пройти по залу · коснитесь витрины, чтобы приблизиться","ドラッグかホイールでホールを移動・ショーケースをタッチでズーム","拖动或使用滚轮游览展厅 · 点击展柜放大查看"]),
("Galería continental", ["Galleria continentale","Galerie continentale","Kontinentale Galerie","Galeria kontynentalna","Континентальная галерея","大陸ギャラリー","洲际展厅"]),
("Sala I · Gloria continental", ["Sala I · Gloria continentale","Salle I · Gloire continentale","Saal I · Kontinentaler Ruhm","Sala I · Chwała kontynentalna","Зал I · Континентальная слава","ホールI・大陸の栄光","一号厅 · 洲际荣耀"]),
("Las noches internacionales que hicieron historia: la máxima competición, las supercopas y los grandes títulos del continente.", ["Le notti internazionali che hanno fatto la storia: la massima competizione, le supercoppe e i grandi titoli del continente.","Les nuits internationales qui ont fait l'histoire : la plus grande compétition, les supercoupes et les grands titres du continent.","Die internationalen Nächte, die Geschichte schrieben: der höchste Wettbewerb, die Supercups und die großen Titel des Kontinents.","Międzynarodowe noce, które przeszły do historii: największe rozgrywki, superpuchary i wielkie tytuły kontynentu.","Международные ночи, вошедшие в историю: главный турнир, суперкубки и великие титулы континента.","歴史を作った国際の夜々：最高峰の大会、スーパーカップ、大陸の大タイトル。","创造历史的国际之夜：最高赛事、超级杯和洲际重要冠军。"]),
("Salón nacional", ["Salone nazionale","Salon national","Nationaler Saal","Salon krajowy","Национальный зал","国内ホール","国内展厅"]),
("Sala II · Dominio nacional", ["Sala II · Dominio nazionale","Salle II · Domination nationale","Saal II · Nationale Dominanz","Sala II · Dominacja krajowa","Зал II · Национальное доминирование","ホールII・国内の支配","二号厅 · 国内统治"]),
("La regularidad de una temporada completa y la emoción de las grandes finales del fútbol nacional.", ["La regolarità di una stagione intera e l'emozione delle grandi finali del calcio nazionale.","La régularité d'une saison complète et l'émotion des grandes finales du football national.","Die Konstanz einer ganzen Saison und die Emotion der großen Finals des nationalen Fußballs.","Regularność całego sezonu i emocje wielkich finałów krajowej piłki.","Стабильность целого сезона и волнение больших финалов национального футбола.","シーズン通しの安定感と、国内サッカーの大決戦の興奮。","完整赛季的稳定发挥和国内足球大赛决赛的激情。"]),
("Sala de los Campeones", ["Sala dei Campioni","Salle des Champions","Halle der Champions","Sala Mistrzów","Зал чемпионов","チャンピオンのホール","冠军之厅"]),
("Sala III · Conquista mundial", ["Sala III · Conquista mondiale","Salle III · Conquête mondiale","Saal III · Welteroberung","Sala III · Podbój świata","Зал III · Мировое покорение","ホールIII・世界制覇","三号厅 · 征服世界"]),
("El club frente al mundo. Una exposición dedicada a los títulos que cruzaron fronteras.", ["Il club contro il mondo. Una mostra dedicata ai titoli che hanno varcato le frontiere.","Le club face au monde. Une exposition dédiée aux titres qui ont franchi les frontières.","Der Club gegen die Welt. Eine Ausstellung für Titel, die Grenzen überschritten.","Klub przeciw światu. Wystawa poświęcona tytułom, które przekroczyły granice.","Клуб против мира. Экспозиция, посвящённая титулам, перешагнувшим границы.","世界と戦ったクラブ。国境を越えたタイトルに捧げる展示。","俱乐部对阵世界。献给那些跨越国界的冠军的展览。"]),
("El escenario mundial: el club frente a los mejores equipos de cada continente.", ["Il palcoscenico mondiale: il club contro le migliori squadre di ogni continente.","La scène mondiale : le club face aux meilleures équipes de chaque continent.","Die Weltbühne: der Club gegen die besten Mannschaften jedes Kontinents.","Scena światowa: klub przeciw najlepszym drużynom każdego kontynentu.","Мировая сцена: клуб против лучших команд каждого континента.","世界の舞台：各大陸の最強チームに挑んだクラブ。","世界舞台：俱乐部与各大洲最强球队的较量。"]),
("La cima del fútbol continental. Cada copa representa una generación, una final y una noche que permanece para siempre.", ["Il vertice del calcio continentale. Ogni coppa rappresenta una generazione, una finale e una notte che resta per sempre.","Le sommet du football continental. Chaque coupe représente une génération, une finale et une nuit éternelle.","Der Gipfel des kontinentalen Fußballs. Jeder Pokal steht für eine Generation, ein Finale und eine Nacht für die Ewigkeit.","Szczyt futbolu kontynentalnego. Każdy puchar to pokolenie, finał i noc, która trwa wiecznie.","Вершина континентального футбола. Каждый кубок — это поколение, финал и ночь, которая остаётся навсегда.","大陸サッカーの頂点。どのカップも一つの世代、一つの決勝、永遠に残る一夜を象徴している。","洲际足球的巅峰。每座奖杯都代表着一个时代、一场决赛和一个永存之夜。"]),
("La prueba de la regularidad. Una temporada entera convertida en un año para el recuerdo.", ["La prova della regolarità. Una stagione intera diventata un anno da ricordare.","L'épreuve de la régularité. Une saison entière devenue une année inoubliable.","Die Prüfung der Konstanz. Eine ganze Saison, die zu einem unvergesslichen Jahr wurde.","Test regularności. Cały sezon zamieniony w niezapomniany rok.","Испытание стабильностью. Целый сезон, ставший незабываемым годом.","安定感の証明。シーズン丸ごとが忘れられない一年になった。","稳定性的考验。整个赛季化作值得铭记的一年。"]),
("La competición del KO: finales, sorpresas y tardes que forman parte de la identidad del club.", ["La competizione a eliminazione: finali, sorprese e pomeriggi che sono parte dell'identità del club.","La compétition à élimination directe : finales, surprises et après-midi qui font partie de l'identité du club.","Der K.-o.-Wettbewerb: Endspiele, Überraschungen und Nachmittage, die zur Identität des Clubs gehören.","Rozgrywki pucharowe: finały, niespodzianki i popołudnia wpisane w tożsamość klubu.","Турнир на выбывание: финалы, сюрпризы и вечера, ставшие частью клубной идентичности.","ノックアウト方式の大会：決勝、番狂わせ、クラブのアイデンティティとなった午後。","淘汰赛制赛事：决赛、冷门和已成为俱乐部身份一部分的午后。"]),
("Museo oficial · Archivo histórico", ["Museo ufficiale · Archivio storico","Musée officiel · Archives historiques","Offizielles Museum · Historisches Archiv","Oficjalne muzeum · Archiwum historyczne","Официальный музей · Исторический архив","公式ミュージアム・歴史アーカイブ","官方博物馆 · 历史档案"]),
("El museo de los campeones", ["Il museo dei campioni","Le musée des champions","Das Museum der Champions","Muzeum mistrzów","Музей чемпионов","チャンピオンズミュージアム","冠军博物馆"]),
("Colección histórica de {club} · Títulos, temporadas y leyendas", ["Collezione storica del {club} · Titoli, stagioni e leggende","Collection historique du {club} · Titres, saisons et légendes","Historische Sammlung von {club} · Titel, Saisons und Legenden","Historyczna kolekcja klubu {club} · Tytuły, sezony i legendy","Историческая коллекция клуба {club} · Титулы, сезоны и легенды","{club}の歴史コレクション・タイトル、シーズン、レジェンド","{club}历史珍藏 · 冠军、赛季与传奇"]),
("trofeos en la historia", ["trofei nella storia","trophées dans l'histoire","Trophäen in der Geschichte","trofeów w historii","трофеев в истории","史上のトロフィー","历史奖杯"]),
("Salas del museo", ["Sale del museo","Salles du musée","Säle des Museums","Sale muzeum","Залы музея","ミュージアムのホール","博物馆展厅"]),
("Vitrina anterior", ["Vetrina precedente","Vitrine précédente","Vorherige Vitrine","Poprzednia gablotka","Предыдущая витрина","前のショーケース","上一个展柜"]),
("Vitrina siguiente", ["Vetrina successiva","Vitrine suivante","Nächste Vitrine","Następna gablotka","Следующая витрина","次のショーケース","下一个展柜"]),
("Elige una vitrina", ["Scegli una vetrina","Choisis une vitrine","Wähle eine Vitrine","Wybierz gablotkę","Выберите витрину","ショーケースを選択","选择展柜"]),
("Selecciona una vitrina para descubrir sus temporadas y recorrer la historia del club.", ["Seleziona una vetrina per scoprire le sue stagioni e ripercorrere la storia del club.","Sélectionne une vitrine pour découvrir ses saisons et parcourir l'histoire du club.","Wähle eine Vitrine, um ihre Saisons zu entdecken und die Vereinsgeschichte zu durchwandern.","Wybierz gablotkę, aby odkryć jej sezony i prześledzić historię klubu.","Выберите витрину, чтобы узнать её сезоны и пройти по истории клуба.","ショーケースを選ぶと、そのシーズンとクラブの歴史をたどれます。","选择展柜，探索其赛季并回顾俱乐部历史。"]),
("Temporadas conquistadas", ["Stagioni conquistate","Saisons conquises","Eroberte Saisons","Zdobyte sezony","Завоёванные сезоны","制覇したシーズン","征服的赛季"]),
("Ficha del trofeo", ["Scheda del trofeo","Fiche du trophée","Trophäen-Steckbrief","Karta trofeum","Карточка трофея","トロフィー詳細","奖杯详情"]),
("Archivo histórico · Exposición permanente", ["Archivio storico · Esposizione permanente","Archives historiques · Exposition permanente","Historisches Archiv · Dauerausstellung","Archiwum historyczne · Ekspozycja stała","Исторический архив · Постоянная экспозиция","歴史アーカイブ・常設展示","历史档案 · 永久展览"]),
("Arrastra la sala o pulsa ← → para cambiar de sala · las flechas de la sala recorren las vitrinas · clic en la vitrina para su ficha", ["Trascina la sala o premi ← → per cambiare sala · le frecce della sala percorrono le vetrine · clic sulla vetrina per la sua scheda","Fais glisser la salle ou utilise ← → pour changer de salle · les flèches de la salle parcourent les vitrines · clique sur la vitrine pour sa fiche","Ziehe den Saal oder drücke ← →, um den Saal zu wechseln · die Pfeile des Saals wandern durch die Vitrinen · Klick auf die Vitrine für ihren Steckbrief","Przeciągnij salę lub naciśnij ← →, aby zmienić salę · strzałki sali przechodzą po gablotach · kliknij gablotę, aby zobaczyć jej kartę","Тяните зал или нажимайте ← → для смены зала · стрелки зала перебирают витрины · клик по витрине — её карточка","ホールをドラッグするか← →でホール移動・ホールの矢印でショーケース巡回・クリックで詳細","拖动展厅或按 ← → 切换展厅 · 展厅箭头浏览展柜 · 点击展柜查看详情"]),
("Archivo histórico · Pieza de colección", ["Archivio storico · Pezzo di collezione","Archives historiques · Pièce de collection","Historisches Archiv · Sammlungsstück","Archiwum historyczne · Eksponat kolekcji","Исторический архив · Экспонат коллекции","歴史アーカイブ・コレクション","历史档案 · 馆藏珍品"]),
("Museo completo", ["Museo completo","Musée complet","Gesamtes Museum","Całe muzeum","Весь музей","ミュージアム全体","完整博物馆"]),
("La colección entera", ["L'intera collezione","Toute la collection","Die ganze Sammlung","Cała kolekcja","Вся коллекция","全コレクション","全部珍藏"]),
("Todas las piezas del club reunidas en una sola sala, de la primera a la última.", ["Tutti i pezzi del club riuniti in una sola sala, dal primo all'ultimo.","Toutes les pièces du club réunies dans une seule salle, de la première à la dernière.","Alle Stücke des Clubs in einem einzigen Saal vereint, vom ersten bis zum letzten.","Wszystkie eksponaty klubu zebrane w jednej sali, od pierwszego do ostatniego.","Все экспонаты клуба собраны в одном зале, от первого до последнего.","クラブの全ピースが一つのホールに集結。最初から最後まで。","俱乐部的所有珍品汇聚一厅，从最初到最新。"]),
("Sin trofeos de museo por ahora — los ascensos y ligas de división inferior figuran en el historial, y la vitrina espera a escribirse temporada a temporada.", ["Nessun trofeo da museo per ora — promozioni e campionati di divisione inferiore figurano nella cronologia, e la vetrina aspetta di essere scritta stagione dopo stagione.","Pas encore de trophées de musée — les montées et les championnats de division inférieure figurent dans l'historique, et la vitrine attend de s'écrire saison après saison.","Noch keine Museumstrophäen — Aufstiege und Ligen der unteren Divisionen stehen in der Historie, und die Vitrine wartet darauf, Saison für Saison beschrieben zu werden.","Na razie brak trofeów muzealnych — awanse i ligi niższych dywizji figurują w historii, a gablota czeka na zapisy sezon po sezonie.","Пока нет музейных трофеев — повышения и лиги низших дивизионов указаны в истории, а витрина ждёт записей сезон за сезоном.","ミュージアム級のトロフィーはまだなし——昇格や下位ディビジョンのリーグは履歴に記載。ショーケースはシーズンごとの刻みを待っている。","暂时没有博物馆级奖杯——升级和低级别联赛冠军已载入史册，展柜等待着一个赛季一个赛季地书写。"]),
("Sala en preparación", ["Sala in preparazione","Salle en préparation","Saal in Vorbereitung","Sala w przygotowaniu","Зал готовится","準備中のホール","筹备中的展厅"]),
("Esta sala todavía no tiene piezas catalogadas.", ["Questa sala non ha ancora pezzi catalogati.","Cette salle n'a pas encore de pièces cataloguées.","Dieser Saal hat noch keine katalogisierten Stücke.","Ta sala nie ma jeszcze skatalogowanych eksponatów.","В этом зале пока нет каталогизированных экспонатов.","このホールにはまだカタログ登録されたピースがありません。","该展厅暂无编目藏品。"]),
# ----- plantilla y leyenda -----
("años", ["anni","ans","Jahre","lat","лет","歳","岁"]),
("Medios", ["Centrocampisti","Milieux","Mittelfeldspieler","Pomocnicy","Полузащитники","ミッドフィルダー","中场"]),
("Continúa", ["Confermato","Maintenu","Bleibt","Zostaje","Остаётся","残留","留队"]),
("Nuevo fichaje", ["Nuovo acquisto","Nouvelle recrue","Neuzugang","Nowy nabytek","Новичок","新加入","新援"]),
("Ascendido del filial", ["Promosso dalla Primavera","Promu de la réserve","Aus der Reserve befördert","Awansowany z rezerw","Поднят из резерва","下部組織から昇格","从预备队提拔"]),
("Baja en el equipo", ["In partenza","Partant","Abgang","Odchodzi","Уходит","退団予定","离队"]),
("Sin jugadores.", ["Nessun giocatore.","Aucun joueur.","Keine Spieler.","Brak zawodników.","Нет игроков.","選手なし。","没有球员。"]),
("No hay plantilla para esta temporada. Activa los datos de ejemplo o importa tus datos.", ["Nessuna rosa per questa stagione. Attiva i dati di esempio o importa i tuoi dati.","Pas d'effectif pour cette saison. Active les données d'exemple ou importe tes données.","Kein Kader für diese Saison. Aktiviere die Beispieldaten oder importiere deine Daten.","Brak kadry na ten sezon. Włącz przykładowe dane lub zaimportuj własne.","Нет состава на этот сезон. Включите примерные данные или импортируйте свои.","このシーズンの選手名鑑はありません。サンプルデータを有効にするか、データをインポートしてください。","该赛季没有阵容。启用示例数据或导入你的数据。"]),
# ----- ficha de jugador -----
("Datos personales", ["Dati personali","Données personnelles","Persönliche Daten","Dane osobowe","Личные данные","個人データ","个人资料"]),
("Lugar de nacimiento", ["Luogo di nascita","Lieu de naissance","Geburtsort","Miejsce urodzenia","Место рождения","出生地","出生地"]),
("Internacional", ["Nazionale","International","Nationalspieler","Reprezentant","Сборная","代表","国家队"]),
("Altura", ["Altezza","Taille","Größe","Wzrost","Рост","身長","身高"]),
("Peso", ["Peso","Poids","Gewicht","Waga","Вес","体重","体重"]),
("C.Técnicas", ["C. tecniche","C. techniques","Technik","Tech.","Техника","技術","技术"]),
("Internac.", ["Naz.","Inter.","Nat.","Reprez.","Сборн.","代表","国家队"]),
("Temp. anterior", ["Stag. prec.","Sais. préc.","Vorsaison","Poprz. sezon","Прошлый сезон","前季","上赛季"]),
("Datos", ["Dati","Données","Daten","Dane","Данные","データ","资料"]),
("Notas", ["Note","Notes","Notizen","Notatki","Заметки","メモ","笔记"]),
("Características técnicas", ["Caratteristiche tecniche","Caractéristiques techniques","Technische Merkmale","Cechy techniczne","Технические характеристики","技術的特徴","技术特点"]),
("Por dónde juega", ["Dove gioca","Où il joue","Wo er spielt","Gdzie gra","Где играет","プレーエリア","活动区域"]),
("Internacionalidades", ["Presenze in nazionale","Capes internationales","Länderspiele","Występy w reprezentacji","Матчи за сборную","代表戦","国家队出场"]),
("Temporada anterior", ["Stagione precedente","Saison précédente","Vorige Saison","Poprzedni sezon","Прошлый сезон","前のシーズン","上赛季"]),
("Sin datos para esta temporada.", ["Nessun dato per questa stagione.","Pas de données pour cette saison.","Keine Daten für diese Saison.","Brak danych dla tego sezonu.","Нет данных для этого сезона.","このシーズンのデータはありません。","暂无该赛季数据。"]),
("Sin datos de la temporada anterior.", ["Nessun dato della stagione precedente.","Pas de données de la saison précédente.","Keine Daten der vorigen Saison.","Brak danych z poprzedniego sezonu.","Нет данных прошлого сезона.","前のシーズンのデータはありません。","暂无上赛季数据。"]),
("Sin datos.", ["Nessun dato.","Pas de données.","Keine Daten.","Brak danych.","Нет данных.","データなし。","暂无数据。"]),
("Escribe aquí tus notas…", ["Scrivi qui le tue note…","Écris tes notes ici…","Schreibe hier deine Notizen…","Zapisz tu swoje notatki…","Пишите свои заметки здесь…","ここにメモを書いてください…","在此写下你的笔记…"]),
("Principal", ["Principale","Principale","Hauptposition","Główna","Основная","メイン","主要"]),
("Secundaria", ["Secondaria","Secondaire","Nebenposition","Dodatkowa","Дополнительная","サブ","次要"]),
# ----- posiciones finas FIFA -----
("Lateral derecho", ["Terzino destro","Latéral droit","Rechtsverteidiger","Prawy obrońca","Правый защитник","右サイドバック","右后卫"]),
("Defensa central", ["Difensore centrale","Défenseur central","Innenverteidiger","Środkowy obrońca","Центральный защитник","センターバック","中后卫"]),
("Lateral izquierdo", ["Terzino sinistro","Latéral gauche","Linksverteidiger","Lewy obrońca","Левый защитник","左サイドバック","左后卫"]),
("Carrilero derecho", ["Esterno destro","Piston droit","Rechter Flügelverteidiger","Prawy wahadłowy","Правый фланговый защитник","右ウイングバック","右翼卫"]),
("Carrilero izquierdo", ["Esterno sinistro","Piston gauche","Linker Flügelverteidiger","Lewy wahadłowy","Левый фланговый защитник","左ウイングバック","左翼卫"]),
("Pivote defensivo", ["Mediano difensivo","Milieu défensif","Defensiver Mittelfeldspieler","Pomocnik defensywny","Опорный полузащитник","守備的ミッドフィルダー","防守型中场"]),
("Mediocentro", ["Centrocampista centrale","Milieu central","Zentraler Mittelfeldspieler","Środkowy pomocnik","Центральный полузащитник","セントラルミッドフィルダー","中前卫"]),
("Interior derecho", ["Mezzala destra","Milieu droit","Rechter Mittelfeldspieler","Prawy pomocnik","Правый полузащитник","右ミッドフィルダー","右中场"]),
("Interior izquierdo", ["Mezzala sinistra","Milieu gauche","Linker Mittelfeldspieler","Lewy pomocnik","Левый полузащитник","左ミッドフィルダー","左中场"]),
("Mediapunta", ["Trequartista","Meneur de jeu","Offensiver Mittelfeldspieler","Rozgrywający","Атакующий полузащитник","トップ下","前腰"]),
("Extremo derecho", ["Ala destra","Ailier droit","Rechter Flügelspieler","Prawy skrzydłowy","Правый вингер","右ウイング","右边锋"]),
("Extremo izquierdo", ["Ala sinistra","Ailier gauche","Linker Flügelspieler","Lewy skrzydłowy","Левый вингер","左ウイング","左边锋"]),
("Segundo delantero", ["Seconda punta","Second attaquant","Zweiter Stürmer","Drugi napastnik","Второй нападающий","セカンドトップ","影锋"]),
("Delantero centro", ["Centravanti","Avant-centre","Mittelstürmer","Środkowy napastnik","Центральный нападающий","センターフォワード","中锋"]),
# ----- entrenador -----
("Sistemas habituales", ["Moduli abituali","Systèmes habituels","Übliche Systeme","Typowe ustawienia","Привычные схемы","得意システム","常用阵型"]),
("Última temporada", ["Ultima stagione","Dernière saison","Letzte Saison","Ostatni sezon","Последний сезон","最終シーズン","最近赛季"]),
("Otros", ["Altro","Autres","Sonstiges","Inne","Прочее","その他","其他"]),
("Declaraciones", ["Dichiarazioni","Déclarations","Statements","Wypowiedzi","Заявления","コメント","言论"]),
("Trayectoria", ["Carriera","Parcours","Karriere","Karriere","Карьера","経歴","职业生涯"]),
("Trayectoria como jugador", ["Carriera da giocatore","Parcours de joueur","Karriere als Spieler","Kariera zawodnicza","Карьера игрока","選手としての経歴","球员生涯"]),
("Trayectoria como entrenador", ["Carriera da allenatore","Parcours d'entraîneur","Karriere als Trainer","Kariera trenerska","Тренерская карьера","監督としての経歴","执教生涯"]),
("Anecdotario", ["Aneddoti","Anecdotes","Anekdoten","Anegdoty","Анекдоты","逸話","轶事"]),
# ----- cabeceras de tabla -----
("Título", ["Titolo","Titre","Titel","Tytuł","Титул","タイトル","冠军"]),
("Temp.", ["Stag.","Sais.","Sai.","Sez.","Сез.","季","赛季"]),
("Equipo", ["Squadra","Équipe","Mannschaft","Drużyna","Команда","チーム","球队"]),
("División", ["Divisione","Division","Liga","Dywizja","Дивизион","ディビジョン","级别"]),
("Part.", ["Pres.","J.","Sp.","M.","И","出場","场"]),
("Gol.", ["Gol","B.","T.","B.","Г","得点","进球"]),
("Selección::nacional", ["Nazionale","Sélection","Nationalmannschaft","Reprezentacja","Сборная","代表","国家队"]),
("Partidos", ["Partite","Matchs","Spiele","Mecze","Матчи","試合","比赛"]),
("Minutos", ["Minuti","Minutes","Minuten","Minuty","Минуты","出場時間","分钟"]),
("Asist.", ["Assist","Passes","Vorlagen","Asysty","Пасы","アシスト","助攻"]),
("Amarillas", ["Gialli","Jaunes","Gelbe","Żółte","Жёлтые","イエロー","黄牌"]),
("Rojas", ["Rossi","Rouges","Rote","Czerwone","Красные","レッド","红牌"]),
("Ganados", ["Vinti","Gagnés","Gewonnen","Wygrane","Победы","勝","胜"]),
("Empatados", ["Pareggiati","Nuls","Unentschieden","Remisy","Ничьи","分","平"]),
("Perdidos", ["Persi","Perdus","Verloren","Porażki","Поражения","敗","负"]),
("Div.", ["Div.","Div.","Liga","Dyw.","Див.","部","级"]),
("Pos.", ["Pos.","Pos.","Pl.","Poz.","Поз.","順位","名次"]),
("Comentario", ["Commento","Commentaire","Kommentar","Komentarz","Комментарий","コメント","备注"]),
# ----- noticia de competición europea (league.js, deuda colateral del recorrido) -----
("El {u} disputará esta temporada la {ec} y la Copa del Rey.", ["Il {u} giocherà in questa stagione la {ec} e la Coppa del Re.","{u} jouera cette saison la {ec} et la Coupe du Roi.","{u} spielt in dieser Saison im {ec} und in der Copa del Rey.","{u} zagra w tym sezonie w {ec} i Pucharze Króla.","{u} в этом сезоне сыграет в {ec} и Кубке Короля.","{u}は今季、{ec}と国王杯に出場する。","{u}本赛季将参加{ec}和国王杯。"]),
]

src = open('public/js/i18n.js', encoding='utf8').read()

# claves existentes en T para no duplicar
m = re.search(r'const T = \{([\s\S]*?)\n  \};', src)
existing = set()
for km in re.finditer(r'^    "((?:[^"\\]|\\.)*)": \[', m.group(1), re.M):
    existing.add(json.loads('"' + km.group(1) + '"'))

dups = [k for k, _ in ROWS if k in existing]
if dups:
    print('DUPLICADOS, no se inserta nada:', dups)
    sys.exit(1)
seen = set()
for k, _ in ROWS:
    if k in seen:
        print('repetida en el lote:', k); sys.exit(1)
    seen.add(k)

def jsstr(s):
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'

bloque = '    // ----- Base de datos y museo (atlas, fichas de club/jugador/entrenador, sala de trofeos) -----\n'
lineas = []
for k, tr in ROWS:
    if len(tr) != 7:
        print('fila sin 7 traducciones:', k); sys.exit(1)
    lineas.append('    ' + jsstr(k) + ': [' + ', '.join(jsstr(x) for x in tr) + '],')
bloque += '\n'.join(lineas) + '\n'

anchor = '\n  };\n  /* eslint-enable max-len */'
if anchor not in src:
    print('no se encuentra el ancla de cierre de T'); sys.exit(1)
src = src.replace(anchor, '\n' + bloque + anchor, 1)
open('public/js/i18n.js', 'w', encoding='utf8').write(src)
print('insertadas', len(ROWS), 'filas; T tenia', len(existing))
