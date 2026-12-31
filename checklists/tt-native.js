(function(){

        /* ========================================================================
           АВТОРИЗАЦИЯ
           ======================================================================== */
        const ADMIN_CREDENTIALS = null;
function __sha256(){return '';}
function __adminPassOk(p){try{return __sha256('tmh-checklist-salt:'+String(p))==='c6a92f1d718a2a74fbbe448c66b70baffa1811636e527d1e3245b6c2e2285147';}catch(e){return false;}}
        let currentUser = null;

        function checkAuth(){const auth=window.__CABINET_AUTH__;if(!auth||!auth.userId||!auth.role)return false;currentUser=(auth.role==="admin"||auth.role==="developer")?"admin":"user";updateUserUI();return true;}

        function doLogin(){return false;}

        function doLogout(){return false;}

        function updateUserUI(){const info=document.getElementById('userInfo');if(info)info.style.display='none';}

        /* ========================================================================
           БАЗА ДАННЫХ ЛОКОМОТИВОВ (из Excel) и депо/места
           ======================================================================== */
        const LOCOMOTIVE_DATA = {
            "2ЭС5К": {
                "746": "ТЧЭ-10 Карасук",
                "827": "ТЧЭ-9 Лянгасово"
            },
            "3ЭС5К": {
                "1673": "ТЧЭ-1 Боготол",
                "1674": "ТЧЭ-1 Боготол",
                "1675": "ТЧЭ-1 Боготол",
                "1676": "ТЧЭ-1 Боготол",
                "1677": "ТЧЭ-1 Боготол",
                "1678": "ТЧЭ-1 Боготол",
                "1679": "ТЧЭ-1 Боготол",
                "1680": "ТЧЭ-1 Боготол",
                "1681": "ТЧЭ-1 Боготол",
                "1682": "ТЧЭ-1 Боготол",
                "1683": "ТЧЭ-1 Боготол",
                "1684": "ТЧЭ-1 Боготол",
                "1685": "ТЧЭ-1 Боготол",
                "1686": "ТЧЭ-1 Боготол",
                "1687": "ТЧЭ-1 Боготол",
                "1688": "ТЧЭ-1 Боготол",
                "1689": "ТЧЭ-1 Боготол",
                "1690": "ТЧЭ-1 Боготол",
                "1691": "ТЧЭ-1 Боготол",
                "1692": "ТЧЭ-1 Боготол",
                "1693": "ТЧЭ-1 Боготол",
                "1694": "ТЧЭ-1 Боготол",
                "1695": "ТЧЭ-1 Боготол"
            },
            "4ЭС5К": {
                "87": "ТЧЭ-8 Смоляниново"
            }
        };

       const DEPOT_PLACES = {
            "ТЧЭ-10 Карасук": ["СЛД-9 КАРАСУК", "АЛТАЙСКАЯ", "АРТЫШТА", "ИРТЫШСКОЕ"],
            "ТЧЭ-11 Тимашевская": ["СЛД-10 ТИМАШЕВСК-КАВ", "СЛД-24 САЛЬСК-ГРУЗОВОЕ", "СЛД-6 ПЕТРОВВАЛЬСКОЕ"],
            "ТЧЭ-7 Петров Вал": ["СЛД-10 ТИМАШЕВСК-КАВ", "СЛД-24 САЛЬСК-ГРУЗОВОЕ", "СЛД-6 ПЕТРОВВАЛЬСКОЕ"],
            "ТЧЭ-5 Кандалакша": ["СЛД-27 КАНДАЛАКША", "СЛД-34 Красноуфимск-Уральский"],
            "ТЧЭ-5 Карталы": ["СЛД-25 АРКАИМ"],
            "ТЧЭ-14 Сальск": ["СЛД-10 ТИМАШЕВСК-КАВ", "СЛД-24 САЛЬСК-ГРУЗОВОЕ", "СЛД-6 ПЕТРОВВАЛЬСКОЕ"],
            "ТЧЭ-9 Лянгасово": ["СЛД-27 КАНДАЛАКША", "СЛД-30 ЛЯНГАСОВО-ЗАП", "СЛД-34 Красноуфимск-Уральский"],
            "ТЧЭ-3 Чита": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК"
            ],
            "ТЧЭ-7 Абакан": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-1 Боготол": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-8 Смоляниново": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-2 Хабаровск-2": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-2 Красноярск": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-11 Белогорск": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-9 Вихоревка": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-7 Улан-Удэ": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-5 Иркутск": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-3 Иланская": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-12 С-Байкальск": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ],
            "ТЧЭ-2 Нижнеудинск": ["СЛД-32 ДАЛЬНЕВОСТОЧНОЕ", "СЛД-21 МАГДАГАЧИ", "СЛД-19 РАЗДОЛЬНОЕ", "СЛД-17 ЧИТА",
                "СЛД-61 КАРЫМСКАЯ", "СЛД-24 ТАЙШЕТ", "СЛД-25 СЕВЕРОБАЙКАЛЬСК", "СЛД-22 НИЖНЕУДИНСКОЕ",
                "СЛД-9 КАНСК-ИЛАНСКИЙ", "СЛД-10 АБАКАН", "СЛД-11 БОГОТОЛ-СИБ", "МЕЖДУРЕЧЕНСК", "МАРИИНСК",
                "ИРКУТСК", "СЛД-38 Приморское"
            ]
        };
        const LOCOMOTIVE_TYPES = Object.keys(LOCOMOTIVE_DATA);

        function kzcNumbersForType(type) {
            if (!type || !LOCOMOTIVE_DATA[type]) return [];
            return Object.keys(LOCOMOTIVE_DATA[type]).sort((a, b) => {
                const na = parseInt(a, 10),
                    nb = parseInt(b, 10);
                if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
                return a.localeCompare(b);
            });
        }

        function kzcRecord(type, number) {
            if (!type || !number || !LOCOMOTIVE_DATA[type]) return null;
            const depot = LOCOMOTIVE_DATA[type][number];
            if (!depot) return null;
            const places = (typeof LOCOMOTIVE_PLACES !== 'undefined' && LOCOMOTIVE_PLACES[type + '|' + number]) ? [LOCOMOTIVE_PLACES[type + '|' + number]] : (DEPOT_PLACES[depot] || []);
            return { depot, places };
        }

        /* ========================================================================
           ДАННЫЕ ТИПОВ, СЕКЦИЙ (без производителя)
           ======================================================================== */
        function getMaxSectionsForType(type) {
            if (type === '2ЭС5К') return 2;
            if (type === '3ЭС5К') return 3;
            if (type === '4ЭС5К') return 4;
            return 0;
        }

        function getSections(type) {
            const count = getMaxSectionsForType(type);
            const sections = [];
            for (let i = 1; i <= count; i++) {
                let typeName = '';
                if (i <= 2) typeName = 'кабина';
                else typeName = 'бустер';
                sections.push({ label: `Секция №${i}`, typeName: typeName });
            }
            return sections;
        }

        /* ========================================================================
           ОПРЕДЕЛЕНИЕ ОБОРУДОВАНИЯ (с полем производителя внутри секции)
           ======================================================================== */
        let EQUIPMENT = [];

        function buildEquipment(type) {
            EQUIPMENT = [];
            if (!type) return;

            function getFieldsForSection() {
                return [{
                    key: 'proizvoditel',
                    label: 'Производитель тягового трансформатора',
                    options: ['ЛЗМ', 'ТТ', 'ЧТЗ'],
                    ok: [],
                    hint: 'Выберите производителя из списка:\nЛЗМ - Люберецкий завод МонтажАвтоматика\nТТ - Тольяттинский трансформатор\nЧТЗ - Чирчикский трансформаторный завод',
                    photo: false
                }, {
                    key: 'zavodskoy_nomer',
                    label: 'Заводской №',
                    type: 'text',
                    hint: 'Прописать заводской номер с маркировочной таблицы аппарата. Если нет информации по заводскому номеру указать "-"',
                    photo: false
                }, {
                    key: 'techi_steklo',
                    label: 'Отсутствуют течи масла из под стекла маслоуказателя',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр установленного на расширителе ТТ маслоуказателя на предмет течи масла из под уплотнительной манжеты прижимной плиты.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'techi_manometr',
                    label: 'Отсутствуют течи масла в месте соединения с манометром',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр места соединения подводящей трубки с корпусом манометра. При обнаружении течи подтянуть ослабевшее соединение, заменить прокладку.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'techi_dem',
                    label: 'Отсутствуют течи масла в датчике-реле давления',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр места соединения подводящей трубки с корпусом датчика-реле давления. При обнаружении течи подтянуть ослабевшее соединение, заменить прокладку.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'techi_radiator',
                    label: 'Отсутствуют течи масла по радиаторам',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр мест крепления радиаторных секций к коллекторам. При обнаружении течи подтянуть болты крепления.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'techi_uplotneniya',
                    label: 'Отсутствуют течи масла по уплотнениям',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр мест выводов вторичных обмоток тягового трансформатора.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'techi_kryshka',
                    label: 'Отсутствуют течи масла по крышке',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр мест соединения бака с крышкой, при обнаружении течи подтянуть болтовые соединения.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'techi_vyvody',
                    label: 'Отсутствуют течи масла по выводам',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр в местах соединения вводов с крышкой, в случае течи масла подтянуть прижимные гайки, при устранении течи по вводам обмоток усилие затяжки крепежа должно соответствовать величинам оговоренным в РЭ на ТТ.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'techi_maslonasos',
                    label: 'Отсутствуют течи масла по маслонасосу',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Провести осмотр фланцевых соединений и клеммной коробки маслонасоса, в случае течи масла подтянуть соответствующий крепеж.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, течь устранена - "Устранено"',
                    photo: true
                }, {
                    key: 'uroven_masla',
                    label: 'Соответствие уровня масла в расширителе ТТ норме (+-15 °С)',
                    options: ['Да', 'Нет', 'Устранено'],
                    ok: ['Да'],
                    hint: 'Уровень масла должен быть на отметке маслоуказателя, соответствующей температуре масла по термометру, допустимое отклонение по шкале маслоуказателя в пределах +10°С от показаний термометра. Запрещается эксплуатация тр-ра при снижении уровня масла в маслоуказателе ниже отметки минус 50°С.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, долили масло - "Устранено"',
                    photo: true
                }, {
                    key: 'soprotivlenie_izolyacii',
                    label: 'Соответствие замера сопротивления изоляции обмотки статора электронасоса (>0,5 МОм)',
                    options: ['Да', 'Нет'],
                    ok: ['Да'],
                    hint: 'Сопротивление изоляции обмотки статора относительно корпуса должно быть не менее 0,5 МОм.\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"',
                    photo: true
                }, {
                    key: 'zavod_nomer_dem',
                    label: 'Указать заводской номер ДЕМ-105С',
                    type: 'text',
                    hint: 'Прописать заводской номер с маркировочной таблицы аппарата. Если нет информации по заводскому номеру указать "-"',
                    photo: false
                }, {
                    key: 'ispolnenie_dem',
                    label: 'Исполнение ДЕМ-105С (-01,-02)',
                    options: ['01', '02'],
                    ok: [],
                    hint: 'ДЕМ-105С-01-2-1 УХЛ3 - "01"\nДЕМ-105С-01-2-1.2 УХЛ3 - "02"',
                    photo: false
                }, {
                    key: 'ispravnoe_dem',
                    label: 'Исправное состояние ДЕМ-105С',
                    options: ['Да', 'Нет', 'Заменен'],
                    ok: ['Да'],
                    hint: 'Датчик-реле давления осуществляет контроль давления масла развиваемого при работе электронасоса для сигнализирования в МСУД. (при работающем маслонасосе проверить на БИ и БС погасание контрольной лампы "Тр-р", в противном случае убедиться в наличии давления масла по манометру не ниже 0,06 МПа и заменить ДЕМ-105С. В случае отсутствия/низкого давления по манометру проверить работу электронасоса, уровень масла в расширителе, положение рукоятки поворотного крана на электронасосе).\nНесоответствий не выявлено - "Да"\nВыявлены несоответствия - "Нет"\nВыявлены несоответствия, заменили на новый - "Заменен"',
                    photo: true
                }];
            }

            const sections = getSections(type);
            EQUIPMENT.push({
                id: 'tt',
                title: 'Тяговый трансформатор',
                getFields: function(instance) {
                    return getFieldsForSection();
                },
                instances: function() {
                    return sections.map(s => ({ section: s.label }));
                }
            });
        }

        /* ========================================================================
           СОСТОЯНИЕ / ХРАНЕНИЕ
           ======================================================================== */
        const LS_KEY = 'checklist_tt_v1';
        let STATE = {
            general: { type: '', number: '', date: '', depot: '', place: '', mileage: '' },
            values: {},
            selectedSections: [],
            changeLog: []
        };

        if (typeof __EMBEDDED_STATE !== 'undefined' && __EMBEDDED_STATE) {
            STATE = __EMBEDDED_STATE;
            localStorage.setItem(LS_KEY, JSON.stringify(STATE));
        }

        function loadState() {
            try {
                const raw = localStorage.getItem(LS_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    STATE = Object.assign({
                        general: { type: '', number: '', date: '', depot: '', place: '', mileage: '' },
                        values: {},
                        selectedSections: [],
                        changeLog: []
                    }, parsed);
                    if (!Array.isArray(STATE.selectedSections)) STATE.selectedSections = [];
                }
            } catch (e) { console.warn('Не удалось загрузить сохранённые данные', e); }
        }
var __psOrigLoad=loadState;
loadState=function(){var prev=STATE;var r=__psOrigLoad.apply(this,arguments);
  try{if(prev&&prev!==STATE&&prev.values&&STATE&&STATE.values){for(var iid in prev.values){var o=prev.values[iid];if(!o)continue;for(var k in o){if(k.slice(-6)==='_photo'&&o[k]){if(!STATE.values[iid])STATE.values[iid]={};if(!STATE.values[iid][k])STATE.values[iid][k]=o[k];}}}}}catch(e){}
  __psRestore();return r;};

/* ===== Подсказка «номер не найден»: объясняет, откуда взят список локомотивов ===== */
function __regHint(){
  var base='Такого номера нет в базе для данного типа электровоза.';
  try{
    if(typeof REGISTRY_INFO==='undefined')return base;
    var i=REGISTRY_INFO;
    if(i.source==='excel')return base+' Список взят из файла zona_riska.xlsx (лист «'+i.sheet+'», локомотивов: '+i.count+'). Проверьте серию и номер в этом листе и что обновлённый файл загружен на сайт (после загрузки подождите 1–3 минуты и откройте чек-лист заново).';
    var why={file:'файл zona_riska.xlsx не удалось прочитать (нет связи или файла нет на сайте)',sheet:'в файле нет листа «'+i.sheet+'»',empty:'в листе «'+i.sheet+'» нет ни одного корректного локомотива'}[i.reason]||'файл не использован';
    return base+' Используется встроенный список, потому что '+why+'.';
  }catch(e){return base;}
}

/* ===== Проверка пробега по таблице (как в комплексном чек-листе) ===== */
function getMileageFromData(type,number){if(!type||!number)return null;if(typeof MILEAGE_DATA==='undefined')return null;return MILEAGE_DATA[type+'_'+number]||null;}
function isValidMileage(mileageStr,type,number){var val=parseInt(mileageStr,10);if(isNaN(val)||val<0)return false;var t=getMileageFromData(type,number);if(t!==null)return val>=t;return val>0;}
function getMileageError(mileageStr,type,number){var val=parseInt(mileageStr,10);if(isNaN(val)||val<0)return 'Введите корректное число (≥ 0)';var t=getMileageFromData(type,number);if(t!==null){if(val<t)return 'Пробег должен быть ≥ '+t+' км (по данным завода)';return null;}if(val<=0)return 'Пробег должен быть больше 0 (данные отсутствуют)';return null;}

/* ===== Узлы осмотра по правилам из zona_riska.xlsx (лист «Узлы») ===== */
var __NR={key:null,only:{},deny:{},matched:[],catalog:[],types:[]};
function __nrN(s){return String(s==null?'':s).toLowerCase().split('ё').join('е').split(' ').join('').split(String.fromCharCode(160)).join('');}
function __nrDg(c){return c>='0'&&c<='9';}
function __nrMatch(cand,rule){
  if(!rule)return false;
  var i=cand.indexOf(rule);
  while(i>=0){
    var before=i>0?cand.charAt(i-1):'',after=cand.charAt(i+rule.length);
    var okA=!after||!(__nrDg(after)&&__nrDg(rule.charAt(rule.length-1)));
    var okB=!before||!(__nrDg(before)&&__nrDg(rule.charAt(0)));
    if(okA&&okB)return true;
    i=cand.indexOf(rule,i+1);
  }
  return false;
}
function __nrNum(cell,n){
  n=String(n==null?'':n).split(' ').join('');if(!n)return false;if(!cell)return true;
  var parts=String(cell).split(';').join(',').split(' ').join(',').split(',');
  for(var i=0;i<parts.length;i++){
    var p=parts[i];if(!p)continue;if(p===n)return true;
    var d=p.indexOf('-');if(d<0)d=p.indexOf('–');if(d<0)d=p.indexOf('—');
    if(d>0){var a=parseInt(p.slice(0,d),10),b=parseInt(p.slice(d+1),10),v=parseInt(n,10);
      if(!isNaN(a)&&!isNaN(b)&&!isNaN(v)&&String(v)===n&&v>=a&&v<=b)return true;}
  }
  return false;
}
function __nrKind(n){
  if(n.indexOf('секци')===0)return 'sec';
  if(n.indexOf('тележк')===0)return 'tel';
  if(__NR.types.indexOf(n)>=0)return 'type';
  return 'eq';
}
function __nrAdd(list,n){list=list||[];if(list.indexOf(n)<0)list.push(n);return list;}
// пересчёт правил для текущего локомотива; true — если локомотив (тип/номер/приписка) изменился
function __nrEval(){
  var g=(typeof STATE!=='undefined'&&STATE&&STATE.general)?STATE.general:{};
  var key=[g.type,g.number,g.depot].join('|');
  if(__NR.key===key)return false;
  __NR.key=key;__NR.only={};__NR.deny={};__NR.matched=[];
  var rules=(typeof NODE_RULES!=='undefined')?NODE_RULES:[];
  rules.forEach(function(r){
    if(r.series&&r.series!==g.type)return;
    if(r.number&&!__nrNum(r.number,g.number))return;
    if(r.depot&&__nrN(r.depot)!==__nrN(g.depot))return;
    __NR.matched.push(r);
    (r.nodes||[]).forEach(function(nm){
      var n=__nrN(nm),k=__nrKind(n);
      if(r.mode==='except')__NR.deny[k]=__nrAdd(__NR.deny[k],n);else __NR.only[k]=__nrAdd(__NR.only[k],n);
    });
  });
  return true;
}
function __nrAllowed(kind,cands){
  var on=__NR.only[kind],dn=__NR.deny[kind];
  var hit=function(list){for(var i=0;i<list.length;i++)for(var j=0;j<cands.length;j++)if(__nrMatch(cands[j],list[i]))return true;return false;};
  if(on&&on.length&&!hit(on))return false;
  if(dn&&dn.length&&hit(dn))return false;
  return true;
}
function __nrReport(){
  try{
    var list=[];
    __NR.matched.forEach(function(r){(r.nodes||[]).forEach(function(nm){
      var n=__nrN(nm),ok=false;
      for(var i=0;i<__NR.catalog.length&&!ok;i++)if(__nrMatch(__NR.catalog[i],n))ok=true;
      if(!ok)list.push('узел «'+nm+'» не найден в этом чек-листе (правило из строки '+r.row+' листа «Узлы»)');
    });});
    var P=window.parent;
    if(P&&P!==window&&P.__RISK_CORE__&&P.__RISK_CORE__.reportNodeIssues)P.__RISK_CORE__.reportNodeIssues(P.eval('MODE'),list);
  }catch(e){}
}
function __nrFilter(){
  if(typeof EQUIPMENT==='undefined')return;
  var g=(STATE&&STATE.general)?STATE.general:{},cat=[];
  try{__nrOrigSec(g.type||'').forEach(function(s){cat.push(__nrN(s.label));});}catch(e){}
  if(typeof ALL_POSSIBLE_TYPES!=='undefined'){__NR.types=ALL_POSSIBLE_TYPES.map(__nrN);}
  EQUIPMENT.forEach(function(eq){
    cat.push(__nrN(eq.name||eq.title||''));cat.push(__nrN(eq.id));
    try{var oi=eq.__nrOrig||eq.instances;(oi.call(eq)||[]).forEach(function(i){
      if(i.section)cat.push(__nrN(i.section));if(i.group)cat.push(__nrN(i.group));if(i.block)cat.push(__nrN(i.block));});}catch(e){}
  });
  __NR.catalog=cat;
  if(typeof ALL_POSSIBLE_TYPES!=='undefined')ALL_POSSIBLE_TYPES=ALL_POSSIBLE_TYPES.filter(function(t){return __nrAllowed('type',[__nrN(t)]);});
  EQUIPMENT=EQUIPMENT.filter(function(eq){return __nrAllowed('eq',[__nrN(eq.name||eq.title||''),__nrN(eq.id)]);});
  EQUIPMENT.forEach(function(eq){
    if(eq.__nrWrapped||typeof eq.instances!=='function')return;
    var oi=eq.instances;eq.__nrOrig=oi;eq.__nrWrapped=true;
    eq.instances=function(){
      var list=oi.apply(this,arguments)||[];
      return list.filter(function(i){
        return(!i.section||__nrAllowed('sec',[__nrN(i.section)]))&&(!i.group||__nrAllowed('tel',[__nrN(i.group)]))&&(!i.block||__nrAllowed('type',[__nrN(i.block)]));
      });
    };
  });
  __nrReport();
}
function __nrPrune(){
  try{
    var ids=EQUIPMENT.map(function(e){return e.id;}),g=STATE.general||{};
    var secOk=function(s){return __nrAllowed('sec',[__nrN(s)]);};
    if(STATE.selected&&STATE.selected.length)STATE.selected=STATE.selected.filter(function(id){return ids.indexOf(id)>=0;});
    if(STATE.selectedSections&&STATE.selectedSections.length)STATE.selectedSections=STATE.selectedSections.filter(secOk);
    if(g.selectedSections&&g.selectedSections.length)g.selectedSections=g.selectedSections.filter(secOk);
    if(g.selectedTypes&&g.selectedTypes.length)g.selectedTypes=g.selectedTypes.filter(function(t){return __nrAllowed('type',[__nrN(t)]);});
    if(g.selectedTelezhki&&g.selectedTelezhki.length)g.selectedTelezhki=g.selectedTelezhki.filter(function(t){return __nrAllowed('tel',[__nrN('Тележка '+t),__nrN(t)]);});
  }catch(e){}
}
var __nrOrigSec=getSections;
getSections=function(type){
  var all=__nrOrigSec.apply(this,arguments);
  try{__nrEval();return all.filter(function(s){return __nrAllowed('sec',[__nrN(s.label)]);});}catch(e){return all;}
};
var __nrOrigBuild=buildEquipment;
buildEquipment=function(type){
  var r=__nrOrigBuild.apply(this,arguments);
  try{__nrEval();__nrFilter();__nrPrune();}catch(e){console.warn('[узлы]',e);}
  return r;
};
function __nrRebuild(){try{if(STATE&&STATE.general&&STATE.general.type)buildEquipment(STATE.general.type);}catch(e){}}
function __nrWrap(orig){return function(){if(__nrEval())__nrRebuild();return orig.apply(this,arguments);};}
if(typeof renderGeneral==='function')renderGeneral=__nrWrap(renderGeneral);
if(typeof renderEquip==='function')renderEquip=__nrWrap(renderEquip);
if(typeof renderPicker==='function')renderPicker=__nrWrap(renderPicker);
if(typeof computeStats==='function')computeStats=__nrWrap(computeStats);
if(typeof updateStats==='function')updateStats=__nrWrap(updateStats);


        /* ===== Защита от переполнения localStorage: при нехватке места фото уходят в IndexedDB ===== */
var __PS={db:null,restored:false,synced:{},chain:Promise.resolve(true),warnAt:0,ready:null};
function __psFlagKey(){return LS_KEY+'__photos_idb';}
function __psFlagOn(){try{return localStorage.getItem(__psFlagKey())==='1';}catch(e){return false;}}
function __psOpen(){
  if(__PS.db)return __PS.db;
  __PS.db=new Promise(function(res,rej){
    if(!window.indexedDB){rej(new Error('IndexedDB недоступен'));return;}
    var r=indexedDB.open('checklist_photos_db',1);
    r.onupgradeneeded=function(e){var d=e.target.result;if(!d.objectStoreNames.contains('photos'))d.createObjectStore('photos');};
    r.onsuccess=function(e){res(e.target.result);};
    r.onerror=function(e){rej(e.target.error);};
  });
  return __PS.db;
}
function __psCollect(){
  var out={};
  if(!STATE||!STATE.values)return out;
  for(var iid in STATE.values){var o=STATE.values[iid];if(!o)continue;
    for(var k in o){if(k.slice(-6)==='_photo'&&o[k])out[LS_KEY+'::'+iid+'::'+k]=o[k];}}
  return out;
}
function __psLight(){
  var lv={};
  for(var iid in STATE.values){var o=STATE.values[iid];if(!o){lv[iid]=o;continue;}
    var c={};for(var k in o){if(k.slice(-6)!=='_photo')c[k]=o[k];}lv[iid]=c;}
  return Object.assign({},STATE,{values:lv});
}
function __psWarn(msg){
  try{
    var now=Date.now();if(now-__PS.warnAt<15000)return;__PS.warnAt=now;
    var old=document.getElementById('__psBanner');if(old)old.remove();
    var d=document.createElement('div');d.id='__psBanner';
    d.setAttribute('style','position:fixed;left:8px;right:8px;top:8px;z-index:99999;background:#b3261e;color:#fff;padding:12px 14px;border-radius:10px;font:600 14px/1.35 sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35)');
    d.textContent='⚠️ '+msg+' ';
    var b=document.createElement('button');b.textContent='Закрыть';
    b.setAttribute('style','margin-left:8px;border:0;border-radius:6px;padding:4px 10px;font-weight:700');
    b.onclick=function(){d.remove();};d.appendChild(b);document.body.appendChild(d);
  }catch(e){console.warn(msg);}
}
function __psSync(){
  var cur=__psCollect();
  return __psOpen().then(function(db){return new Promise(function(res,rej){
    var tx=db.transaction('photos','readwrite'),st=tx.objectStore('photos'),k;
    for(k in cur){if(__PS.synced[k]!==cur[k])st.put(cur[k],k);}
    if(__PS.restored){for(k in __PS.synced){if(!(k in cur))st.delete(k);}}
    tx.oncomplete=function(){
      for(var k2 in cur)__PS.synced[k2]=cur[k2];
      if(__PS.restored){for(var k3 in __PS.synced){if(!(k3 in cur))delete __PS.synced[k3];}}
      res(true);};
    tx.onerror=function(){rej(tx.error);};tx.onabort=function(){rej(tx.error);};
  });}).catch(function(e){console.warn('IndexedDB: сохранение фото не удалось',e);return false;});
}
function __psRestore(){
  if(!__psFlagOn()){__PS.restored=true;return Promise.resolve(false);}
  var prefix=LS_KEY+'::';
  __PS.ready=__psOpen().then(function(db){return new Promise(function(res,rej){
    var found={},tx=db.transaction('photos','readonly'),req=tx.objectStore('photos').openCursor(IDBKeyRange.bound(prefix,prefix+String.fromCharCode(65535)));
    req.onsuccess=function(e){var c=e.target.result;if(c){found[c.key]=c.value;c.continue();}else res(found);};
    req.onerror=function(){rej(req.error);};
  });}).then(function(found){
    var any=false;
    for(var key in found){
      var rest=key.slice(prefix.length),sep=rest.indexOf('::');if(sep<0)continue;
      var iid=rest.slice(0,sep),pk=rest.slice(sep+2);
      if(!STATE.values[iid])STATE.values[iid]={};
      if(!STATE.values[iid][pk]){STATE.values[iid][pk]=found[key];any=true;}
      __PS.synced[key]=found[key];
    }
    __PS.restored=true;
    if(any){try{if(typeof renderEquip==='function')renderEquip();if(typeof updateStats==='function')updateStats();if(typeof updateFindBadge==='function')updateFindBadge();}catch(e){console.warn(e);}}
    return any;
  }).catch(function(e){__PS.restored=true;console.warn('IndexedDB: чтение фото не удалось',e);__psWarn('Не удалось прочитать фото из памяти браузера. Загрузите сохранённый JSON-файл с фото.');return false;});
  return __PS.ready;
}
function __psReady(){return __PS.ready||Promise.resolve(false);}
function __psClear(){
  try{localStorage.removeItem(__psFlagKey());}catch(e){}
  __PS.synced={};__PS.restored=true;
  __psOpen().then(function(db){var tx=db.transaction('photos','readwrite'),prefix=LS_KEY+'::';
    var req=tx.objectStore('photos').openCursor(IDBKeyRange.bound(prefix,prefix+String.fromCharCode(65535)));
    req.onsuccess=function(e){var c=e.target.result;if(c){c.delete();c.continue();}};}).catch(function(){});
}
function __psOverflow(silent){
  __PS.chain=__PS.chain.then(function(){return __psSync();}).then(function(ok){
    if(!ok)throw new Error('idb');
    try{localStorage.setItem(__psFlagKey(),'1');}catch(e){localStorage.removeItem(LS_KEY);localStorage.setItem(__psFlagKey(),'1');}
    localStorage.setItem(LS_KEY,JSON.stringify(__psLight()));
    if(!silent)showToast('Сохранено в браузере (фото — в расширенном хранилище)');
    return true;
  }).catch(function(e){
    console.warn('Save failed',e);
    __psWarn('Данные НЕ сохранены: память браузера переполнена. Сделайте «Экспорт JSON» (с фото) и не закрывайте вкладку.');
    return false;
  });
  return __PS.chain;
}
function saveState(silent){
  if(!STATE||!STATE.general)return false;try{var __qfn=window.__queueCloudState;if(__qfn)__qfn(LS_KEY,STATE,__psLight(),__psCollect(),__psSync);}catch(__qe){console.warn('Очередь синхронизации недоступна',__qe);}
  if(__psFlagOn()){
    try{localStorage.setItem(LS_KEY,JSON.stringify(__psLight()));}
    catch(e){__psWarn('Данные НЕ сохранены: память браузера переполнена. Сделайте «Экспорт JSON» (с фото).');return false;}
    __PS.chain=__PS.chain.then(function(){return __psSync();}).then(function(ok){
      if(!ok)__psWarn('Фото не удалось сохранить в браузере. Сделайте «Экспорт JSON» (с фото).');return ok;});
    if(!silent)showToast('Сохранено в браузере');
    return true;
  }
  try{localStorage.setItem(LS_KEY,JSON.stringify(STATE));}
  catch(e){__psOverflow(silent);return false;}
  if(!silent)showToast('Сохранено в браузере');
  return true;
}


        function fullClearState() { __psClear();
            localStorage.removeItem(LS_KEY);
            STATE = {
                general: { type: '', number: '', date: '', depot: '', place: '', mileage: '' },
                values: {},
                selectedSections: [],
                changeLog: []
            };
            buildEquipment('');
        }

        function showToast(msg) {
            const t = document.getElementById('toast');
            t.textContent = msg;
            t.classList.add('show');
            clearTimeout(showToast._t);
            showToast._t = setTimeout(() => t.classList.remove('show'), 1600);
        }

        /* ========================================================================
           РЕНДЕР: ОБЩИЕ ДАННЫЕ (с автоподстановкой приписки и места)
           ======================================================================== */
        function fillSelectOptions(select, options, currentVal, placeholderText) {
            select.innerHTML = '';
            const blank = document.createElement('option');
            blank.value = '';
            blank.textContent = placeholderText || '— выберите —';
            select.appendChild(blank);
            for (const o of options) {
                const op = document.createElement('option');
                op.value = o;
                op.textContent = o;
                select.appendChild(op);
            }
            select.value = (currentVal !== undefined && currentVal !== null && options.includes(currentVal)) ? currentVal :
                '';
        }

        function refreshChain(changedKey) {
            const type = STATE.general.type || '';
            const number = STATE.general.number || '';
            if (changedKey === 'type') {
                STATE.general.number = '';
                STATE.general.depot = '';
                STATE.general.place = '';
                STATE.selectedSections = [];
            }
            if (changedKey === 'number') {
                const rec = kzcRecord(type, number);
                STATE.general.depot = rec ? rec.depot : '';
                STATE.general.place = '';
            }
        }

        function renderGeneral() {
            const grid = document.getElementById('generalGrid');
            grid.innerHTML = '';
            const type = STATE.general.type || '';
            const number = STATE.general.number || '';
            const rec = kzcRecord(type, number);

            // Дата
            const dateWrap = document.createElement('div');
            dateWrap.className = 'field';
            const dateLabel = document.createElement('label');
            dateLabel.textContent = 'Дата осмотра';
            dateWrap.appendChild(dateLabel);
            const dateInput = document.createElement('input');
            dateInput.type = 'date';
            dateInput.value = STATE.general.date || '';
            dateInput.addEventListener('input', () => { STATE.general.date = dateInput.value;
                saveState(true);
                updateStats(); });
            dateWrap.appendChild(dateInput);
            grid.appendChild(dateWrap);

            // Тип
            const typeWrap = document.createElement('div');
            typeWrap.className = 'field';
            const typeLabel = document.createElement('label');
            typeLabel.textContent = 'Тип электровоза';
            typeWrap.appendChild(typeLabel);
            const typeSelect = document.createElement('select');
            fillSelectOptions(typeSelect, LOCOMOTIVE_TYPES, type, '— выберите тип —');
            typeSelect.addEventListener('change', function() {
                const val = this.value;
                STATE.general.type = val;
                refreshChain('type');
                document.getElementById('locomotiveTypeTag').textContent = val || '—';
                buildEquipment(val);
                saveState(true);
                renderGeneral();
                renderSectionsSelection();
                renderEquip();
                updateStats();
                if (val) showToast('Тип электровоза изменён на ' + val);
                else showToast('Выберите тип электровоза');
            });
            typeWrap.appendChild(typeSelect);
            grid.appendChild(typeWrap);

            // Номер (с валидацией)
            const numWrap = document.createElement('div');
            numWrap.className = 'field';
            const numLabel = document.createElement('label');
            numLabel.textContent = 'Номер электровоза';
            numWrap.appendChild(numLabel);
            const numInput = document.createElement('input');
            numInput.type = 'text';
            numInput.placeholder = 'Введите номер электровоза';
            numInput.value = number;
            numInput.disabled = !type;
            numInput.classList.add('number-input');
            const errorHint = document.createElement('div');
            errorHint.className = 'error-hint';
            errorHint.textContent = __regHint();
            numWrap.appendChild(numInput);
            numWrap.appendChild(errorHint);

            function validateNumber() {
                const val = numInput.value.trim();
                if (val === '') {
                    STATE.general.number = '';
                    refreshChain('number');
                    saveState(true);
                    renderGeneral();
                    updateStats();
                    numInput.classList.remove('error');
                    errorHint.classList.remove('show');
                    return true;
                }
                const validNumbers = kzcNumbersForType(type);
                if (!validNumbers.includes(val)) {
                    numInput.classList.add('error');
                    errorHint.classList.add('show');
                    return false;
                } else {
                    const __numChanged = (STATE.general.number !== val);
                    STATE.general.number = val;
                    if (__numChanged) refreshChain('number'); // сброс приписки/места только при реальной смене номера
                    saveState(true);
                    renderGeneral();
                    updateStats();
                    numInput.classList.remove('error');
                    errorHint.classList.remove('show');
                    return true;
                }
            }

            numInput.addEventListener('blur', function(e) {
                const valid = validateNumber();
                if (!valid) {
                    setTimeout(() => this.focus(), 0);
                }
            });
            numInput.addEventListener('input', function() {
                this.classList.remove('error');
                errorHint.classList.remove('show');
            });
            numInput.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.blur();
                }
            });
            if (!type) {
                const hint = document.createElement('div');
                hint.className = 'hint-lock';
                hint.textContent = 'Сначала выберите тип электровоза';
                numWrap.appendChild(hint);
            }
            grid.appendChild(numWrap);

            // Приписка (только для чтения, автоматически)
            const depotWrap = document.createElement('div');
            depotWrap.className = 'field';
            const depotLabel = document.createElement('label');
            depotLabel.textContent = 'Приписка электровоза';
            depotWrap.appendChild(depotLabel);
            const depotInput = document.createElement('input');
            depotInput.type = 'text';
            depotInput.value = rec ? rec.depot : '';
            depotInput.readOnly = true;
            depotInput.classList.add('auto-filled');
            depotWrap.appendChild(depotInput);
            grid.appendChild(depotWrap);

            // Место осмотра (выбор из списка, зависит от приписки)
            const placeWrap = document.createElement('div');
            placeWrap.className = 'field';
            const placeLabel = document.createElement('label');
            placeLabel.textContent = 'Место осмотра';
            placeWrap.appendChild(placeLabel);
            const placeSelect = document.createElement('select');
            let places = [];
            if (rec && rec.depot && DEPOT_PLACES[rec.depot]) {
                places = (rec.places && rec.places.length) ? rec.places : DEPOT_PLACES[rec.depot];
            }
            fillSelectOptions(placeSelect, places, STATE.general.place || '', rec ? '— выберите место —' :
                '— сначала выберите номер —');
            placeSelect.disabled = !rec;
            placeSelect.addEventListener('change', function() {
                STATE.general.place = this.value;
                saveState(true);
                updateStats();
                renderGeneral();
            });
            placeWrap.appendChild(placeSelect);
            grid.appendChild(placeWrap);

            // Пробег
            const mileWrap = document.createElement('div');
            mileWrap.className = 'field';
            const mileLabel = document.createElement('label');
            mileLabel.textContent = 'Пробег электровоза от постройки, км';
            mileWrap.appendChild(mileLabel);
            const mileInput = document.createElement('input');
            mileInput.type = 'text';
            mileInput.value = STATE.general.mileage || '';
            mileInput.placeholder = 'Введите пробег (только цифры)';
            const isReady = type && rec && (STATE.general.place || '');
            mileInput.disabled = !isReady;
            const mileErr = document.createElement('div');
            mileErr.className = 'error-hint';
            mileErr.style.display = 'none';
            function __mileCheck() {
                const v = mileInput.value, t = STATE.general.type, n = STATE.general.number;
                const err = (v && t && n) ? getMileageError(v, t, n) : null;
                mileInput.classList.toggle('error', !!err);
                mileInput.dataset.mileInvalid = err ? '1' : '';
                mileErr.textContent = err || '';
                mileErr.style.display = err ? 'block' : 'none';
            }
            mileInput.addEventListener('input', function() {
                this.value = this.value.replace(/[^0-9]/g, '');
                STATE.general.mileage = this.value;
                __mileCheck();
                saveState(true);
                updateStats();
            });
            mileInput.addEventListener('change', function() {
                this.value = this.value.replace(/[^0-9]/g, '');
                STATE.general.mileage = this.value;
                __mileCheck();
                saveState(true);
                updateStats();
            });
            mileWrap.appendChild(mileInput);
            mileWrap.appendChild(mileErr);
            __mileCheck();
            if (!isReady) {
                const hint = document.createElement('div');
                hint.className = 'hint-lock';
                if (!type) hint.textContent = 'Сначала выберите тип и номер электровоза';
                else if (!rec) hint.textContent = 'Введите корректный номер электровоза';
                else if (!STATE.general.place) hint.textContent = 'Выберите место осмотра';
                mileWrap.appendChild(hint);
            }
            grid.appendChild(mileWrap);

            document.getElementById('locomotiveTypeTag').textContent = type || '—';
            renderSectionsSelection();
        }

        function renderSectionsSelection() {
            const container = document.getElementById('sectionsSelection');
            const type = STATE.general.type || '';
            if (!type) {
                container.innerHTML = '<div style="color:var(--ink-dim);font-size:12px;">Выберите тип электровоза для выбора секций</div>';
                return;
            }

            const sectionObjects = getSections(type);
            const selected = STATE.selectedSections || [];

            container.innerHTML = '';
            const label = document.createElement('div');
            label.style.cssText = 'font-size:11.5px;color:var(--ink-dim);font-weight:600;margin-bottom:8px;';
            label.textContent = 'Выберите секции для осмотра';
            container.appendChild(label);

            const chipsWrapper = document.createElement('div');
            chipsWrapper.className = 'picker';

            const allChip = document.createElement('div');
            const allSelected = selected.length === sectionObjects.length;
            allChip.className = 'chip' + (allSelected ? ' active' : '');
            allChip.innerHTML = `<span>Все</span>`;
            allChip.onclick = function() {
                if (allSelected) {
                    STATE.selectedSections = [];
                } else {
                    STATE.selectedSections = sectionObjects.map(s => s.label);
                }
                saveState(true);
                renderSectionsSelection();
                renderEquip();
                updateStats();
            };
            chipsWrapper.appendChild(allChip);

            for (const s of sectionObjects) {
                const chip = document.createElement('div');
                const isActive = selected.includes(s.label);
                chip.className = 'chip' + (isActive ? ' active' : '');
                const typeName = s.typeName ? ` (${s.typeName})` : '';
                chip.innerHTML = `<span>${s.label}${typeName}</span>`;
                chip.onclick = function() {
                    const idx = STATE.selectedSections.indexOf(s.label);
                    if (idx >= 0) {
                        STATE.selectedSections.splice(idx, 1);
                    } else {
                        STATE.selectedSections.push(s.label);
                    }
                    saveState(true);
                    renderSectionsSelection();
                    renderEquip();
                    updateStats();
                };
                chipsWrapper.appendChild(chip);
            }
            container.appendChild(chipsWrapper);
        }

        /* ========================================================================
           ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
           ======================================================================== */
        function instId(eqId, instance) {
            return [eqId, instance.section].join('|');
        }

        function getVal(iid, key) { return (STATE.values[iid] && STATE.values[iid][key]) || ''; }

        function setVal(iid, key, val) {
            if (!STATE.values[iid]) STATE.values[iid] = {};
            STATE.values[iid][key] = val;
            try {
                if (!Array.isArray(STATE.changeLog)) STATE.changeLog = [];
                STATE.changeLog.push({ t: Date.now(), user: (typeof currentUser !== 'undefined' ? currentUser : ''), iid, key, val: key.endsWith('_photo') ? (val ? '[фото]' : '[фото удалено]') : val });
                if (STATE.changeLog.length > 500) STATE.changeLog.splice(0, STATE.changeLog.length - 500);
            } catch (e) {}
            saveState(true);
            updateStats();
        }

        function computeFlag(eq, iid) {
            let anyFilled = false;
            let hasBad = false;
            const fields = eq.getFields({});
            for (const field of fields) {
                const val = getVal(iid, field.key);
                if (val && val !== '') {
                    anyFilled = true;
                    if (val === "Не требуется") continue;
                    if (field.key === 'proizvoditel' || field.key === 'zavodskoy_nomer' ||
                        field.key === 'zavod_nomer_dem' || field.key === 'ispolnenie_dem') {
                        continue;
                    }
                    if (field.ok && field.ok.length > 0 && !field.ok.includes(val)) {
                        hasBad = true;
                    }
                }
            }
            if (!anyFilled) return { state: 'na', label: 'Нет' };
            return hasBad ? { state: 'bad', label: 'Да' } : { state: 'ok', label: 'Нет' };
        }

        function compressImage(file, maxSize, quality, callback) {
            const reader = new FileReader();
            reader.onload = function(e) {
                const img = new Image();
                img.onload = function() {
                    let width = img.width;
                    let height = img.height;
                    if (width > maxSize || height > maxSize) {
                        const ratio = Math.min(maxSize / width, maxSize / height);
                        width = Math.round(width * ratio);
                        height = Math.round(height * ratio);
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    const dataUrl = canvas.toDataURL('image/jpeg', quality);
                    callback(dataUrl);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }

        function updatePhotoRequirementForField(iid, fieldKey, card) {
            if (!card) card = document.querySelector(`.inst[data-iid="${CSS.escape(iid)}"]`);
            if (!card) return;
            const row = card.querySelector(`.frow[data-field-key="${fieldKey}"]`);
            if (!row) return;
            const photoArea = row.querySelector('.photo-area');
            if (!photoArea) return;
            const btns = photoArea.querySelectorAll('.photo-btn');
            const val = getVal(iid, fieldKey);
            const photoData = getVal(iid, fieldKey + '_photo');
            const required = !!(val && val !== '' && val !== 'Да' && val !== 'Не требуется' && !photoData);
            btns.forEach(btn => {
                btn.classList.toggle('photo-required', required);
                btn.title = required ? 'Требуется фото' : 'Добавить фото';
            });
        }

        function addPhotoSupport(row, field, iid) {
            const photoKey = field.key + '_photo';
            const photoData = getVal(iid, photoKey);

            const photoWrap = document.createElement('div');
            photoWrap.className = 'photo-area';

            const preview = document.createElement('img');
            preview.className = 'photo-preview';
            preview.style.display = photoData ? 'block' : 'none';
            preview.alt = 'Фото';

            const cameraInput = document.createElement('input');
            cameraInput.type = 'file';
            cameraInput.accept = 'image/*';
            cameraInput.capture = 'environment';
            cameraInput.style.display = 'none';

            const galleryInput = document.createElement('input');
            galleryInput.type = 'file';
            galleryInput.accept = 'image/*';
            galleryInput.style.display = 'none';

            const cameraBtn = document.createElement('button');
            cameraBtn.className = 'photo-btn';
            cameraBtn.textContent = '📸 Сделать фото';

            const galleryBtn = document.createElement('button');
            galleryBtn.className = 'photo-btn';
            galleryBtn.textContent = '🖼️ Выбрать из галереи';

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'photo-delete';
            deleteBtn.textContent = '✕';
            deleteBtn.style.display = photoData ? 'inline-block' : 'none';

            if (photoData) {
                preview.src = photoData;
            }

            function handleFile(file) {
                if (!file) return;
                cameraBtn.textContent = '⏳';
                cameraBtn.disabled = true;
                galleryBtn.disabled = true;
                compressImage(file, 800, 0.7, function(compressedDataUrl) {
                    setVal(iid, photoKey, compressedDataUrl);
                    preview.src = compressedDataUrl;
                    preview.style.display = 'block';
                    deleteBtn.style.display = 'inline-block';
                    requestAnimationFrame(() => {
                        cameraBtn.textContent = '📸 Сделать фото';
                        cameraBtn.disabled = false;
                        galleryBtn.disabled = false;
                        updatePhotoRequirementForField(iid, field.key);
                        showToast('Фото прикреплено');
                        updateStats();
                    });
                });
            }

            cameraBtn.addEventListener('click', (e) => {
                e.preventDefault();
                cameraInput.click();
            });

            galleryBtn.addEventListener('click', (e) => {
                e.preventDefault();
                galleryInput.click();
            });

            cameraInput.addEventListener('change', function() {
                const file = this.files[0];
                if (file) handleFile(file);
                this.value = '';
            });

            galleryInput.addEventListener('change', function() {
                const file = this.files[0];
                if (file) handleFile(file);
                this.value = '';
            });

            deleteBtn.addEventListener('click', (e) => {
                e.preventDefault();
                setVal(iid, photoKey, '');
                preview.src = '';
                preview.style.display = 'none';
                deleteBtn.style.display = 'none';
                requestAnimationFrame(() => {
                    updatePhotoRequirementForField(iid, field.key);
                    showToast('Фото удалено');
                    updateStats();
                });
            });

            photoWrap.appendChild(preview);
            photoWrap.appendChild(cameraBtn);
            photoWrap.appendChild(galleryBtn);
            photoWrap.appendChild(deleteBtn);
            photoWrap.appendChild(cameraInput);
            photoWrap.appendChild(galleryInput);
            row.appendChild(photoWrap);

            setTimeout(() => {
                updatePhotoRequirementForField(iid, field.key);
            }, 50);
        }

        /* ========================================================================
           ПОСТРОЕНИЕ СТРОКИ ПОЛЯ (С ПОДДЕРЖКОЙ БЛОКИРОВКИ)
           ======================================================================== */
        function fieldRow(eq, instance, iid, field) {
            const row = document.createElement('div');
            row.className = 'frow';
            row.dataset.fieldKey = field.key;
            const lbl = document.createElement('div');
            lbl.className = 'flabel';
            lbl.innerHTML = field.label + (field.hint ? `<span class="hint">${field.hint.replace(/\n/g, '<br>')}</span>` :
                '');
            row.appendChild(lbl);

            const controlWrap = document.createElement('div');
            controlWrap.style.display = 'grid';
            controlWrap.style.gridTemplateColumns = '1fr';

            const prodVal = getVal(iid, 'proizvoditel');
            const isLocked = (prodVal === 'тТТ' || prodVal === 'тЧТЗ') && field.key !== 'proizvoditel';

            if (field.type === 'text') {
                const input = document.createElement('input');
                input.type = 'text';
                input.placeholder = 'Введите значение';
                const currentVal = getVal(iid, field.key);
                input.value = currentVal;
                input.disabled = isLocked;
                if (isLocked) {
                    input.value = 'Не требуется';
                    setVal(iid, field.key, 'Не требуется');
                }
                input.addEventListener('input', function() {
                    if (!this.disabled) {
                        setVal(iid, field.key, this.value.trim());
                        updateStats();
                    }
                });
                controlWrap.appendChild(input);
            } else {
                if (isLocked) {
                    const span = document.createElement('span');
                    span.className = 'field-disabled';
                    span.textContent = 'Не требуется';
                    controlWrap.appendChild(span);
                    if (getVal(iid, field.key) !== 'Не требуется') {
                        setVal(iid, field.key, 'Не требуется');
                    }
                } else {
                    const select = document.createElement('select');
                    const blank = document.createElement('option');
                    blank.value = '';
                    blank.textContent = '— выбрать —';
                    select.appendChild(blank);
                    for (const o of field.options) {
                        const op = document.createElement('option');
                        op.value = o;
                        op.textContent = o;
                        select.appendChild(op);
                    }
                    const savedValue = getVal(iid, field.key);
                    if (savedValue === 'Не требуется') {
                        setVal(iid, field.key, '');
                        select.value = '';
                    } else {
                        select.value = savedValue;
                    }

                    if (savedValue === 'Да') row.classList.add('frow-ok');
                    else if (savedValue === 'Нет' || savedValue === 'Заменен') row.classList.add('frow-bad');

                    select.addEventListener('change', function() {
                        const val = this.value;
                        setVal(iid, field.key, val);
                        row.classList.remove('frow-ok', 'frow-bad');
                        if (val === 'Да') row.classList.add('frow-ok');
                        else if (val === 'Нет' || val === 'Заменен') row.classList.add('frow-bad');
                        if (field.photo !== false) {
                            updatePhotoRequirementForField(iid, field.key);
                        }
                        refreshInstance(eq, instance, iid);
                        updateStats();

                        if (field.key === 'proizvoditel') {
                            handleProducerChange(eq, instance, iid, val);
                        }
                    });
                    controlWrap.appendChild(select);
                }
            }

            row.appendChild(controlWrap);

            if (field.photo !== false) {
                addPhotoSupport(row, field, iid);
            }

            return row;
        }

        /* ========================================================================
           ОБРАБОТКА СМЕНЫ ПРОИЗВОДИТЕЛЯ
           ======================================================================== */
        function handleProducerChange(eq, instance, iid, newProducer) {
            const allFields = eq.getFields(instance);
            for (let f of allFields) {
                if (f.key === 'proizvoditel') continue;
                if (newProducer === 'тТТ' || newProducer === 'тЧТЗ') {
                    setVal(iid, f.key, 'Не требуется');
                } else {
                    setVal(iid, f.key, '');
                }
            }
            renderEquip();
            updateStats();
        }

        function buildInstanceCard(eq, instance, idx) {
            const iid = instId(eq.id, instance);
            const card = document.createElement('div');
            card.className = 'inst';
            card.dataset.iid = iid;
            const head = document.createElement('div');
            head.className = 'ih';
            const lbl = document.createElement('div');
            lbl.innerHTML = `<span class="lbl">${instance.section}</span>`;
            head.appendChild(lbl);
            const pill = document.createElement('span');
            pill.className = 'pill na';
            pill.textContent = '—';
            head.appendChild(pill);
            card.appendChild(head);

            const fields = eq.getFields(instance);
            for (const field of fields) {
                card.appendChild(fieldRow(eq, instance, iid, field));
            }

            const autoRow = document.createElement('div');
            autoRow.className = 'frow auto';
            const autoLbl = document.createElement('div');
            autoLbl.className = 'flabel';
            autoLbl.textContent = 'Наличие выявленных несоответствий';
            const autoVal = document.createElement('div');
            autoVal.className = 'val na';
            autoVal.textContent = '—';
            autoRow.appendChild(autoLbl);
            autoRow.appendChild(autoVal);
            card.appendChild(autoRow);
            card._pill = pill;
            card._autoVal = autoVal;
            refreshInstance(eq, instance, iid, card);
            return card;
        }

        function refreshInstance(eq, instance, iid, card) {
            card = card || document.querySelector(`.inst[data-iid="${CSS.escape(iid)}"]`);
            if (!card) return;
            const flag = computeFlag(eq, iid);
            card.classList.remove('flag-ok', 'flag-bad');
            card._pill.className = 'pill ' + flag.state;
            card._pill.textContent = flag.label;
            card._autoVal.className = 'val ' + flag.state;
            card._autoVal.textContent = flag.label;
            if (flag.state === 'ok') card.classList.add('flag-ok');
            if (flag.state === 'bad') card.classList.add('flag-bad');
            updateStats();
        }

        /* ========================================================================
           РЕНДЕР ОБОРУДОВАНИЯ
           ======================================================================== */
        function renderEquip() {
            const root = document.getElementById('equipRoot');
            const type = STATE.general.type || '';

            if (!type) {
                root.innerHTML =
                    `<div class="select-type-message"><span class="icon">🚆</span><div class="title">Укажите тип электровоза</div><div class="sub">Для отображения чек-листа необходимо заполнить тип электровоза в разделе «Общие данные»</div></div>`;
                updateStats();
                return;
            }

            const selectedSections = STATE.selectedSections || [];
            const allSections = getSections(type).map(s => s.label);

            if (selectedSections.length === 0) {
                root.innerHTML =
                    `<div class="select-type-message"><span class="icon">📋</span><div class="title">Выберите секции</div><div class="sub">Сначала выберите секции для осмотра</div></div>`;
                updateStats();
                return;
            }

            const active = EQUIPMENT.filter(e => true);
            if (active.length === 0) {
                root.innerHTML =
                    `<div class="card" style="margin-top:22px;color:var(--ink-dim);text-align:center;">Нет оборудования для отображения.</div>`;
                updateStats();
                return;
            }

            const sectionsToShow = selectedSections.length > 0 ? selectedSections : allSections;

            root.innerHTML = '';

            for (const eq of active) {
                const wrap = document.createElement('div');
                wrap.className = 'equip';
                const eh = document.createElement('div');
                eh.className = 'eh';
                const totalVisible = eq.instances().filter(inst =>
                    sectionsToShow.includes(inst.section)
                ).length;
                eh.innerHTML = `<h2>${eq.title}</h2><span class="badge">${totalVisible} секц.</span>`;
                wrap.appendChild(eh);

                const instances = eq.instances();
                const bySection = {};
                instances.forEach((inst, idx) => {
                    if (!sectionsToShow.includes(inst.section)) return;
                    bySection[inst.section] = bySection[inst.section] || [];
                    bySection[inst.section].push({ inst, idx });
                });

                const sectionNames = Object.keys(bySection);
                const accordionStateKey = `accordion_${eq.id}`;
                let accordionState = {};
                try {
                    const saved = localStorage.getItem(accordionStateKey);
                    if (saved) accordionState = JSON.parse(saved);
                } catch (e) {}
                if (Object.keys(accordionState).length === 0) {
                    sectionNames.forEach((name) => { accordionState[name] = true; });
                }

                for (const sectionName of sectionNames) {
                    const items = bySection[sectionName];
                    const wrapper = document.createElement('div');
                    wrapper.className = 'sec-wrapper';

                    const header = document.createElement('div');
                    header.className = 'sec-header';
                    const isOpen = accordionState[sectionName] !== false;
                    const icon = document.createElement('span');
                    icon.className = 'sec-toggle-icon' + (isOpen ? '' : ' collapsed');
                    icon.textContent = '▼';
                    header.innerHTML = `<span>${sectionName}</span>`;
                    header.appendChild(icon);
                    wrapper.appendChild(header);

                    const body = document.createElement('div');
                    body.className = 'sec-body' + (isOpen ? '' : ' collapsed');
                    body.dataset.sectionName = sectionName;
                    const secEl = document.createElement('div');
                    secEl.className = 'sec';
                    const h3 = document.createElement('h3');
                    h3.textContent = sectionName;
                    secEl.appendChild(h3);

                    const grp = document.createElement('div');
                    grp.className = 'grp';
                    for (const it of items) {
                        grp.appendChild(buildInstanceCard(eq, it.inst, it.idx));
                    }
                    secEl.appendChild(grp);
                    body.appendChild(secEl);
                    wrapper.appendChild(body);

                    header.addEventListener('click', function(e) {
                        const bodyEl = this.nextElementSibling;
                        const iconEl = this.querySelector('.sec-toggle-icon');
                        const isNowCollapsed = bodyEl.classList.toggle('collapsed');
                        iconEl.classList.toggle('collapsed', isNowCollapsed);
                        accordionState[sectionName] = !isNowCollapsed;
                        localStorage.setItem(accordionStateKey, JSON.stringify(accordionState));
                        updateStats();
                    });
                    wrap.appendChild(wrapper);
                }
                root.appendChild(wrap);
            }
            updateStats();
        }

        /* ========================================================================
           ПОДСЧЁТ СТАТИСТИКИ
           ======================================================================== */
        function computeStats() {
            const generalFields = ['date', 'type', 'number', 'depot', 'place', 'mileage'];
            let filledGeneral = 0;
            for (const f of generalFields) { if (f === 'mileage') { if (STATE.general.mileage && isValidMileage(STATE.general.mileage, STATE.general.type, STATE.general.number)) filledGeneral++; } else if (STATE.general[f] && STATE.general[f] !== '') filledGeneral++; }

            let totalInstances = 0,
                okInstances = 0,
                badInstances = 0;
            let allFieldsCount = 0,
                filledFieldsCount = 0;
            const type = STATE.general.type || '';
            if (type) {
                const active = EQUIPMENT.filter(e => true);
                const selectedSections = STATE.selectedSections || [];
                const allSections = getSections(type).map(s => s.label);
                const sectionsToShow = selectedSections.length > 0 ? selectedSections : allSections;
                for (const eq of active) {
                    const instances = eq.instances();
                    for (const inst of instances) {
                        if (!sectionsToShow.includes(inst.section)) continue;
                        totalInstances++;
                        const iid = instId(eq.id, inst);
                        const flag = computeFlag(eq, iid);
                        if (flag.state === 'ok') okInstances++;
                        if (flag.state === 'bad') badInstances++;
                        const fields = eq.getFields(inst).filter(field=>!field.hidden);
                        for (const f of fields) {
                            allFieldsCount++;
                            const val = getVal(iid, f.key);
                            if (val && val !== '') filledFieldsCount++;
                            if (f.photo !== false) {
                                const photoRequired = !!(val && val !== '' && val !== 'Да' && val !== 'Не требуется');
                                if (photoRequired) {
                                    allFieldsCount++;
                                    const photoData = getVal(iid, f.key + '_photo');
                                    if (photoData) filledFieldsCount++;
                                }
                            }
                        }
                    }
                }
            }

            const totalFields = generalFields.length + allFieldsCount;
            const filledTotal = filledGeneral + filledFieldsCount;
            const percent = totalFields ? Math.floor(100 * filledTotal / totalFields) : 0;

            return {
                totalInstances,
                okInstances,
                badInstances,
                allFieldsCount,
                filledFieldsCount,
                filledGeneral,
                totalFields,
                filledTotal,
                percent
            };
        }

        /* ========================================================================
           СТАТИСТИКА (ОБНОВЛЕНИЕ DOM) + УПРАВЛЕНИЕ КНОПКОЙ ЭКСПОРТА
           ======================================================================== */
        
/* Обязательное оформление акта осмотра */
function inspectionActFingerprint(){
 const copy={...STATE};delete copy.inspectionAct;
 return JSON.stringify(copy);
}
function inspectionActIsValid(){
 const a=STATE&&STATE.inspectionAct;
 return !!(computeStats().percent>=100&&a&&a.filePath&&a.snapshot===inspectionActFingerprint());
}
function renderInspectionAct(percent,badInstances){
 const root=document.getElementById('nativeApp')||document.getElementById('biApp')||document.body;
 let panel=document.getElementById('inspectionActPanel');
 if(!panel){
  panel=document.createElement('section');panel.id='inspectionActPanel';
  panel.style.cssText='margin:14px 0;padding:16px;border:1px solid #cbd9e8;border-radius:14px;background:#f7fbff;color:#173653';
  const stat=document.getElementById('statBar');if(stat&&stat.parentNode)stat.parentNode.insertBefore(panel,stat.nextSibling);else root.prepend(panel);
 }
 const act=STATE.inspectionAct||{};
 const valid=inspectionActIsValid();
 const stale=!!act.filePath&&!valid;
 const statusOptions=Number(badInstances)>0
  ? '<option value="nevz">Акт подписан представителем НЭВЗ</option><option value="both">Акт подписан обеими сторонами</option>'
  : '<option value="clear">Без несоответствий</option>';
 const statusLabel=act.status==='nevz'?'Акт подписан представителем НЭВЗ':act.status==='both'?'Акт подписан обеими сторонами':'Без несоответствий';
 const ready=Number(percent)>=100;
 const fileLine=act.fileName?'<div style="margin-top:8px;font-size:13px">Файл: <b>'+String(act.fileName).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+'</b></div>':'';
 panel.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><b style="font-size:16px">Акт осмотра</b><div style="font-size:12px;color:#60758b;margin-top:4px">'+(valid?'Акт оформлен и действителен':stale?'Данные чек-листа изменились — акт необходимо оформить заново':ready?'Чек-лист заполнен на 100%. Сформируйте акт.':'Акт станет доступен после заполнения на 100%')+'</div></div><button type="button" id="inspectionActStart" style="border:0;border-radius:9px;padding:11px 16px;font-weight:750;background:'+(ready?'#0877c9':'#aab8c6')+';color:white;cursor:'+(ready?'pointer':'not-allowed')+'" '+(!ready?'disabled':'')+'>'+(valid?'Изменить акт':'Сформировать акт')+'</button></div>'+
 (valid?'<div style="margin-top:12px;padding:12px;background:#e8f7ef;border-radius:9px;color:#176744">✓ '+statusLabel+fileLine+'</div>':'')+
 '<div id="inspectionActEditor" style="display:'+(act.editing||stale?'block':'none')+';margin-top:14px;padding-top:14px;border-top:1px solid #d8e3ee">'+
 '<label style="display:block;font-weight:700;font-size:13px;margin-bottom:7px">Состояние акта</label><select id="inspectionActStatus" style="width:100%;max-width:520px;padding:11px;border:1px solid #c7d5e4;border-radius:8px;background:white">'+statusOptions+'</select>'+
 '<label style="display:block;font-weight:700;font-size:13px;margin:14px 0 7px">Загрузить файл акта осмотра</label><input id="inspectionActFile" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*" style="max-width:100%">'+
 '<div style="font-size:11px;color:#64788c;margin-top:5px">Поддерживаются PDF и изображения. Файл обязателен.</div>'+
 '<button type="button" id="inspectionActSave" style="margin-top:13px;border:0;border-radius:9px;padding:11px 16px;background:#0877c9;color:white;font-weight:750">Сохранить акт</button><span id="inspectionActMessage" style="margin-left:10px;font-size:12px"></span></div>';
 if(valid&&act.filePath){const open=document.createElement('button');open.type='button';open.textContent='Открыть файл акта';open.style.cssText='margin-top:10px;border:1px solid #8bb5d8;border-radius:8px;padding:8px 12px;background:white;color:#075a9c;font-weight:700';open.onclick=async()=>{try{const url=await window.__getInspectionActUrl(act.filePath);window.open(url,'_blank','noopener');}catch(error){alert(error.message||'Не удалось открыть файл акта');}};panel.appendChild(open);}
 const status=document.getElementById('inspectionActStatus');if(status)status.value=(Number(badInstances)>0?(act.status==='both'?'both':'nevz'):'clear');
 const start=document.getElementById('inspectionActStart');
 if(start){
  start.className='btn primary';
  start.textContent=valid?'Открыть акт осмотра':'Сформировать акт';
  start.style.cssText='margin:0 6px;min-height:42px;padding:10px 16px;font-weight:750;white-space:nowrap;'+(ready?'background:#0877c9;border-color:#0877c9;color:white;':'');
  const bottomBar=document.querySelector('.footbar');
  if(bottomBar&&start.parentElement!==bottomBar)bottomBar.appendChild(start);
 }
 if(start)start.onclick=()=>{const editor=document.getElementById('inspectionActEditor');if(editor)editor.style.display='block';if(STATE.inspectionAct)STATE.inspectionAct.editing=true;};
 const save=document.getElementById('inspectionActSave');
 if(save)save.onclick=async()=>{
  const msg=document.getElementById('inspectionActMessage'),file=document.getElementById('inspectionActFile')?.files?.[0],chosen=document.getElementById('inspectionActStatus')?.value;
  if(Number(percent)<100){if(msg)msg.textContent='Оформить акт можно только после заполнения чек-листа на 100%';return;}
  if(!file&&!STATE.inspectionAct?.filePath){if(msg)msg.textContent='Прикрепите файл акта';return;}
  if(!chosen){if(msg)msg.textContent='Выберите состояние акта';return;}
  if(file&&file.size>15*1024*1024){if(msg)msg.textContent='Максимальный размер файла — 15 МБ';return;}
  if(file&&!(/^(application\/pdf|image\/(jpeg|png|webp))$/i.test(file.type)||/\.(pdf|jpe?g|png|webp)$/i.test(file.name))){if(msg)msg.textContent='Формат файла не поддерживается';return;}
  save.disabled=true;if(msg)msg.textContent='Загружаем файл…';
  try{
   let uploaded=STATE.inspectionAct||{};
   if(file){
    if(typeof window.__uploadInspectionAct!=='function')throw new Error('Загрузка файла временно недоступна');
    const result=await window.__uploadInspectionAct(file,LS_KEY);
    uploaded={...uploaded,fileName:file.name,filePath:result.path,fileUrl:result.url,uploadedAt:new Date().toISOString()};
   }
   uploaded.status=chosen;uploaded.snapshot=inspectionActFingerprint();uploaded.createdAt=uploaded.createdAt||new Date().toISOString();delete uploaded.editing;
   STATE.inspectionAct=uploaded;saveState(true);renderInspectionAct(percent,badInstances);
  }catch(error){if(msg)msg.textContent=error.message||'Не удалось сохранить акт';}
  finally{save.disabled=false;}
 };
 const exportBtn=document.getElementById('btnExport')||document.getElementById('btnExportWithPhotos');
 if(exportBtn){exportBtn.disabled=!valid;exportBtn.title=valid?'Экспорт Excel доступен':'Для экспорта Excel необходимо оформить акт осмотра и загрузить его файл';exportBtn.style.opacity=valid?'1':'.45';exportBtn.style.pointerEvents=valid?'auto':'none';}
}

function updateStats() {
            const stats = computeStats();
            document.getElementById('statTotal').textContent = stats.totalInstances;
            document.getElementById('statOk').textContent = stats.okInstances;
            document.getElementById('statBad').textContent = stats.badInstances;
            document.getElementById('statFilled').textContent = stats.percent + '%';
            const bar = document.getElementById('statProgressFill');
            if (bar) bar.style.width = stats.percent + '%';

            const exportBtn = document.getElementById('btnExport');
            if (currentUser === 'admin') {
                exportBtn.disabled = false;
                exportBtn.title = 'Администратор: экспорт доступен всегда';
            } else {
                if (stats.percent >= 100) {
                    exportBtn.disabled = false;
                    exportBtn.title = 'Чек-лист заполнен на 100%, экспорт разрешён';
                } else {
                    exportBtn.disabled = true;
                    exportBtn.title = 'Экспорт доступен только при 100% заполнении (сейчас ' + stats.percent + '%)';
                }
            }
            renderInspectionAct(stats.percent,stats.badInstances);updateFindBadge();
        }

        /* ========================================================================
           ЭКСПОРТ (С ФОТО) — имя файла: дата_серия_номер_Чек-лист_ТТ.xlsx
           ======================================================================== */
        async function exportWithPhotos() {
    if(!inspectionActIsValid()){showToast('⚠️ Для экспорта необходимо оформить акт осмотра и загрузить его файл');return;} try{await __psReady();}catch(e){}
            try { const __ml = STATE.general.mileage || ''; if (!isValidMileage(__ml, STATE.general.type || '', STATE.general.number || '')) { showToast('⚠️ Некорректный пробег: ' + (getMileageError(__ml, STATE.general.type || '', STATE.general.number || '') || '')); return; }
                if (currentUser !== 'admin') {
                    const stats = computeStats();
                    if (stats.percent < 100) {
                        showToast('⚠️ Экспорт доступен только при 100% заполнении чек-листа');
                        return;
                    }
                }

                if (typeof ExcelJS === 'undefined') {
                    showToast('⚠️ Библиотека ExcelJS не загружена. Проверьте подключение к интернету.');
                    return;
                }

                const type = STATE.general.type || '';
                if (!type) {
                    showToast('⚠️ Сначала выберите тип электровоза');
                    return;
                }

                const workbook = new ExcelJS.Workbook();
                workbook.creator = 'Чек-лист ТР-50 (Тяговый трансформатор)';
                const wsData = workbook.addWorksheet('Данные');
                const wsPhotos = workbook.addWorksheet('Фотографии');
                const wsSummary = workbook.addWorksheet('Сводная');
                const MAX_OPS_COLUMNS = 30;
                let opsOverflowCount = 0;
                const summaryIssues = [];

                const commonHeaders = [
                    'Дата осмотра', 'Место осмотра', 'Приписка эл-за', 'Серия эл-за',
                    'Номер эл-за', 'Пробег эл-за', 'Уведомление поставщика, добавление записи в УНГУ',
                    'Узел', 'Деталь', 'СЕКЦИЯ', 'БЛОК', 'СХ. №', 'Заводской №'
                ];

                const dataOpsHeaders = [];
                for (let i = 1; i <= MAX_OPS_COLUMNS; i++) {
                    dataOpsHeaders.push(`Контрольная операция ${i}`);
                    dataOpsHeaders.push(`Соответствие контроля ${i}`);
                }
                wsData.addRow([...commonHeaders, ...dataOpsHeaders]);

                const photoOpsHeaders = [];
                for (let i = 1; i <= MAX_OPS_COLUMNS; i++) {
                    photoOpsHeaders.push(`Контрольная операция ${i}`);
                    photoOpsHeaders.push(`Фото ${i}`);
                }
                wsPhotos.addRow([...commonHeaders, ...photoOpsHeaders]);

                const selectedSections = STATE.selectedSections || [];
                const allSections = getSections(type).map(s => s.label);
                const sectionsToShow = selectedSections.length > 0 ? selectedSections : allSections;

                const active = EQUIPMENT.filter(e => true);

                for (const eq of active) {
                    const instances = eq.instances();
                    for (const inst of instances) {
                        if (!sectionsToShow.includes(inst.section)) continue;
                        const iid = instId(eq.id, inst);
                        const fields = eq.getFields(inst).filter(field=>!field.hidden);

                        const commonData = [
                            STATE.general.date || '',
                            STATE.general.place || '',
                            STATE.general.depot || '',
                            STATE.general.type || '',
                            STATE.general.number || '',
                            STATE.general.mileage || '',
                            '',
                            eq.title,
                            '',
                            inst.section,
                            '',
                            '',
                            getVal(iid, 'zavodskoy_nomer') || ''
                        ];

                        const ops = [];
                        for (const field of fields) {
                            const value = getVal(iid, field.key) || '';
                            const photoVal = field.photo === false ? '' : (getVal(iid, field.key + '_photo') || '');
                            ops.push({ label: field.label, value, photo: photoVal });
                        }
                        const flag = computeFlag(eq, iid);
                        ops.push({ label: 'Наличие выявленных несоответствий', value: flag.label, photo: '' });

                        if (flag.state === 'bad') {
                            summaryIssues.push({ node: eq.title, section: inst.section, place: '', comment: flag.label });
                        }
                        if (ops.length > MAX_OPS_COLUMNS) {
                            opsOverflowCount++;
                            console.warn('Превышен лимит колонок экспорта (' + MAX_OPS_COLUMNS + ') для узла "' + eq.title + '", секция ' + inst.section + '. Часть проверок не попадёт в файл.');
                        }

                        const rowData = [...commonData];
                        for (let i = 0; i < MAX_OPS_COLUMNS; i++) {
                            if (i < ops.length) {
                                rowData.push(ops[i].label);
                                rowData.push(ops[i].value);
                            } else {
                                rowData.push('');
                                rowData.push('');
                            }
                        }
                        wsData.addRow(rowData);

                        const rowPhoto = [...commonData];
                        for (let i = 0; i < MAX_OPS_COLUMNS; i++) {
                            if (i < ops.length) {
                                rowPhoto.push(ops[i].label);
                                rowPhoto.push('');
                            } else {
                                rowPhoto.push('');
                                rowPhoto.push('');
                            }
                        }
                        const rowPhotoObj = wsPhotos.addRow(rowPhoto);
                        const rowPhotoIndex = rowPhotoObj.number;

                        for (let i = 0; i < MAX_OPS_COLUMNS && i < ops.length; i++) {
                            const photoData = ops[i].photo;
                            if (photoData && photoData.startsWith('data:image')) {
                                const colIndex = 13 + 2 * i + 1;
                                const base64Data = photoData.split(',')[1];
                                const mime = photoData.match(/data:(image\/\w+);/)?.[1] || 'image/png';
                                const extension = mime.split('/')[1] || 'png';
                                const imageId = workbook.addImage({
                                    base64: base64Data,
                                    extension: extension,
                                });
                                wsPhotos.addImage(imageId, {
                                    tl: { col: colIndex, row: rowPhotoIndex - 1 },
                                    ext: { width: 100, height: 100 },
                                });
                                rowPhotoObj.height = 105;
                            }
                        }
                    }
                }

                for (let i = 0; i < MAX_OPS_COLUMNS; i++) {
                    const colIdx = 13 + 2 * i + 1;
                    wsPhotos.getColumn(colIdx).width = 25;
                }

                const stats = computeStats();
                wsSummary.addRow(['Сводная информация по чек-листу']);
                wsSummary.addRow(['Электровоз', (STATE.general.type || '') + ' № ' + (STATE.general.number || '')]);
                wsSummary.addRow(['Дата осмотра', STATE.general.date || '']);
                wsSummary.addRow(['Всего проверенных позиций', stats.totalInstances]);
                wsSummary.addRow(['Без замечаний', stats.okInstances]);
                wsSummary.addRow(['С замечаниями', stats.badInstances]);
                wsSummary.addRow(['Заполнено полей, %', stats.percent]);
                wsSummary.addRow([]);
                wsSummary.addRow(['Узел', 'Секция', 'Место/деталь', 'Замечание']);
                if (summaryIssues.length === 0) {
                    wsSummary.addRow(['Несоответствий не выявлено']);
                } else {
                    for (const issue of summaryIssues) {
                        wsSummary.addRow([issue.node, issue.section, issue.place, issue.comment]);
                    }
                }
                wsSummary.getColumn(1).width = 30;
                wsSummary.getColumn(2).width = 14;
                wsSummary.getColumn(3).width = 30;
                wsSummary.getColumn(4).width = 40;

                if (opsOverflowCount > 0) {
                    showToast('⚠️ У ' + opsOverflowCount + ' позици(й) больше ' + MAX_OPS_COLUMNS + ' проверок — часть данных не попала в файл (см. консоль)');
                }

                const wsHistory = workbook.addWorksheet('История изменений');
                wsHistory.addRow(['Дата и время', 'Пользователь', 'Позиция', 'Поле', 'Значение']);
                const changeLog = Array.isArray(STATE.changeLog) ? STATE.changeLog : [];
                if (changeLog.length === 0) {
                    wsHistory.addRow(['Журнал изменений пуст']);
                } else {
                    for (const entry of changeLog) {
                        const dt = new Date(entry.t);
                        const dtStr = isNaN(dt.getTime()) ? '' : dt.toLocaleString('ru-RU');
                        wsHistory.addRow([dtStr, entry.user || '', entry.iid || '', entry.key || '', entry.val !== undefined ? String(entry.val) : '']);
                    }
                }
                wsHistory.getColumn(1).width = 20;
                wsHistory.getColumn(2).width = 12;
                wsHistory.getColumn(3).width = 25;
                wsHistory.getColumn(4).width = 20;
                wsHistory.getColumn(5).width = 35;

        const __actBook=workbook;
        const __actData=STATE.inspectionAct||{};
        const __actSheet=__actBook.addWorksheet('Акт осмотра');
        __actSheet.addRows([['Параметр','Значение'],['Состояние',__actData.status==='nevz'?'Акт подписан представителем НЭВЗ':__actData.status==='both'?'Акт подписан обеими сторонами':'Без несоответствий'],['Файл акта',__actData.fileName||''],['Путь к файлу в хранилище',__actData.filePath||''],['Дата загрузки',__actData.uploadedAt||''],['Статус оформления','Оформлен']]);
        __actSheet.getColumn(1).width=30;__actSheet.getColumn(2).width=75;
                const buffer = await workbook.xlsx.writeBuffer();
                const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');

                const date = STATE.general.date || 'без_даты';
                const typeVal = STATE.general.type || 'без_серии';
                const numberVal = STATE.general.number || 'без_номера';
                const baseName = `${date}_${typeVal}_${numberVal}_Чек-лист_ТТ`;
                const safeBase = baseName.replace(/[\/\\:*?"<>|]/g, '_');
                a.download = `${safeBase}.xlsx`;

                a.href = url;
                a.click();
                URL.revokeObjectURL(url);
                showToast('✅ Экспорт выполнен успешно');
            } catch (e) {
                console.error(e);
                showToast('⚠️ Ошибка при экспорте: ' + e.message);
            }
        }

        /* ========================================================================
           СОХРАНЕНИЕ КАК ФАЙЛ (HTML) — имя по шаблону
           ======================================================================== */
        function saveAsHtmlFile() {
            saveState(true);
            const htmlContent = document.documentElement.outerHTML;
            const stateJson = JSON.stringify(STATE);
            const embeddedScript = `<script>\nconst __EMBEDDED_STATE = ${stateJson};\n<\/script>\n`;
            let newHtml = htmlContent;
            const headCloseTag = '</head>';
            const headCloseIndex = newHtml.indexOf(headCloseTag);
            if (headCloseIndex !== -1) {
                newHtml = newHtml.slice(0, headCloseIndex) + embeddedScript + newHtml.slice(headCloseIndex);
            } else {
                const bodyCloseTag = '</body>';
                const bodyCloseIndex = newHtml.indexOf(bodyCloseTag);
                if (bodyCloseIndex !== -1) {
                    newHtml = newHtml.slice(0, bodyCloseIndex) + embeddedScript + newHtml.slice(bodyCloseIndex);
                }
            }
            const blob = new Blob([newHtml], { type: 'text/html; charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');

            const date = STATE.general.date || 'без_даты';
            const typeVal = STATE.general.type || 'без_серии';
            const numberVal = STATE.general.number || 'без_номера';
            const baseName = `${date}_${typeVal}_${numberVal}_Чек-лист_ТТ`;
            const safeBase = baseName.replace(/[\/\\:*?"<>|]/g, '_');
            a.download = `${safeBase}.html`;

            a.href = url;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showToast('✅ Файл сохранён');
        }

        /* ========================================================================
           ДИАЛОГ ВЫБОРА "ПРОДОЛЖИТЬ / НОВЫЙ"
           ======================================================================== */
        function normalizeChecklistState(){
  const defaults={general:{type:'',number:'',date:'',depot:'',place:'',mileage:''},values:{},selectedSections:[],changeLog:[]};
  STATE=Object.assign({},defaults,STATE&&typeof STATE==='object'?STATE:{});
  STATE.general=Object.assign({},defaults.general,STATE.general&&typeof STATE.general==='object'?STATE.general:{});
  if(!STATE.values||typeof STATE.values!=='object'||Array.isArray(STATE.values))STATE.values={};
  if(!Array.isArray(STATE.selectedSections))STATE.selectedSections=[];
  if(!Array.isArray(STATE.changeLog))STATE.changeLog=[];
}

let dialogShown = false;

        function showContinueDialogOrStart() {
  if (dialogShown) return;
  if (typeof __EMBEDDED_STATE !== 'undefined' && __EMBEDDED_STATE) {
    startApp(false);
    return;
  }
  const hasSaved = localStorage.getItem(LS_KEY) !== null;
  const dialog = document.getElementById('continueDialog');
  const description = dialog && dialog.querySelector('p');
  const continueButton = document.getElementById('continueBtn');
  if (description) description.textContent = hasSaved
    ? 'Найден сохранённый чек-лист. Продолжить работу с ним или начать новую проверку?'
    : 'Сохранённый чек-лист не найден. Можно начать новую проверку; кнопка продолжения откроет пустую форму.';
  if (continueButton) continueButton.textContent = hasSaved ? 'Продолжить заполнять' : 'Открыть форму';
  if (dialog) dialog.style.display = 'flex';
  dialogShown = true;
}

        function startApp(useNew){
  if(useNew)fullClearState();
  else loadState();
  normalizeChecklistState();
  const savedType=STATE.general.type||'';
  try {
    if(savedType && !LOCOMOTIVE_TYPES.includes(savedType)){
      try{localStorage.setItem(LS_KEY+'_recovery_backup',JSON.stringify(STATE));}catch(e){}
      STATE.general.type='';
      STATE.selectedSections=[];
      if(STATE.general.selectedSections)STATE.general.selectedSections=[];
    }
    buildEquipment(STATE.general.type||'');
    renderGeneral();renderSectionsSelection();renderEquip();updateStats();
  } catch(startError) {
    console.error('Ошибка восстановления чек-листа; сохранённая копия оставлена для восстановления:',startError);
    try{localStorage.setItem(LS_KEY+'_recovery_backup',JSON.stringify(STATE));}catch(e){}
    try{localStorage.removeItem(LS_KEY);}catch(e){}
    STATE={general:{type:'',number:'',date:'',depot:'',place:'',mileage:''},values:{},selectedSections:[],changeLog:[]};
    normalizeChecklistState();
    buildEquipment('');
    renderGeneral();
    renderSectionsSelection();
    renderEquip();
    updateStats();
    if(typeof showToast==='function')showToast('Сохранение было повреждено. Форма восстановлена; копия данных сохранена.');
  }
  document.getElementById('continueDialog').style.display='none';
  dialogShown=true;
  if(!window._autosaveStarted){
    window._autosaveStarted=true;
    window.addEventListener('beforeunload',function(){saveState(true);});
    setInterval(()=>saveState(true),20000);
  }
}

        /* ========================================================================
           ТЕМЫ / ИНИЦИАЛИЗАЦИЯ
           ======================================================================== */
        const THEME_KEY = 'checklist_theme_v1';
        const THEME_VALUES = ['tmh', 'standard', 'dark'];

        function applyTheme(theme) {
            const t = THEME_VALUES.includes(theme) ? theme : 'tmh';
            const root=document.getElementById('ttChecklistRoot');if(root)root.setAttribute('data-theme',t);
            document.querySelectorAll('#themeSwitch button').forEach(b => {
                b.classList.toggle('active', b.dataset.themeValue === t);
            });
            try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
        }

        function initThemeSwitch() {
            document.querySelectorAll('#themeSwitch button').forEach(b => {
                b.addEventListener('click', () => applyTheme(b.dataset.themeValue));
            });
            let saved = 'tmh';
            try { saved = localStorage.getItem(THEME_KEY) || 'tmh'; } catch (e) {}
            applyTheme(saved);
        }


        /* ========================================================================
           ЭКСПОРТ / ИМПОРТ JSON
           ======================================================================== */
        function exportJson() {
            saveState(true);
            const data = JSON.parse(JSON.stringify(STATE));
            let includePhotos = false;
            if (typeof hasAnyPhotos === 'function' && hasAnyPhotos()) {
                includePhotos = confirm('📷 Обнаружены фотографии.\n\nВключить их в JSON-файл?\n\n• ОК — с фото (большой файл, только для личного архива)\n• Отмена — без фото (компактный файл, подходит для передачи разработчику)');
                if (!includePhotos) {
                    for (const iid in data.values) { if (data.values[iid]) { for (const k in data.values[iid]) { if (k.endsWith('_photo')) delete data.values[iid][k]; } } }
                }
            }
            data._meta = { version: 2, checklist: 'tt', exportedAt: new Date().toISOString(), withPhotos: includePhotos };
            const json = JSON.stringify(data);
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const tv = STATE.general.type || 'без_серии';
            const nv = STATE.general.number || '';
            const baseName = tv + (nv ? '_' + nv : '') + '_ТТ' + (includePhotos ? '_с_фото' : '_без_фото');
            const sb = baseName.replace(/[\/\\:*?"<>|]/g, '_');
            a.download = `${sb}.json`;
            a.href = url; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
            showToast('✅ JSON экспортирован' + (includePhotos ? ' (с фото)' : ' (компактный)'));
        }
        function importJson() { document.getElementById('jsonFileInput').click(); }
        function handleJsonFile(file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const json = JSON.parse(e.target.result);
                    if (typeof json !== 'object' || !json.general || typeof json.values !== 'object') throw new Error('Неверный формат JSON');
                    STATE = json; delete STATE._meta;
                    if (!Array.isArray(STATE.selectedSections)) STATE.selectedSections = [];
                    if (!Array.isArray(STATE.selected)) STATE.selected = [];
                    saveState(true);
                    const type = STATE.general.type || '';
                    buildEquipment(type);
                    renderGeneral();
                    if (typeof renderSectionsSelection === 'function') renderSectionsSelection();
                    renderEquip();
                    updateStats();
                    showToast('✅ JSON загружен, данные восстановлены');
                } catch (err) {
                    showToast('⚠️ Ошибка загрузки JSON: ' + err.message);
                    console.error(err);
                }
            };
            reader.onerror = function() { showToast('⚠️ Ошибка чтения файла'); };
            reader.readAsText(file);
        }

        /* ========================================================================
           ПОИСК НЕЗАПОЛНЕННЫХ ПОЛЕЙ
           ======================================================================== */
        function getUnfilledElements() {
            const list = [];
            document.querySelectorAll('#generalGrid select, #generalGrid input').forEach(c => {
                if (c.disabled || c.readOnly) return;
                if (!c.value || c.value === '' || (c.dataset && c.dataset.mileInvalid === '1')) list.push({ el: c.closest('.field') || c, focus: c });
            });
            document.querySelectorAll('#equipRoot select, #equipRoot input[type="text"]').forEach(c => {
                if (c.disabled) return;
                if (c.offsetParent === null) return;
                if (!c.value || c.value === '') list.push({ el: c.closest('.frow') || c.closest('.field-row') || c.closest('.field') || c, focus: c });
            });
            // Строки с ответом, но без обязательного фото — та же формула, что подсвечивает кнопку "Требуется фото"
            document.querySelectorAll('#equipRoot .frow[data-field-key]').forEach(row => {
                if (row.offsetParent === null) return;
                if (!row.querySelector('.photo-area')) return;
                const card = row.closest('.inst[data-iid]');
                if (!card) return;
                const iid = card.dataset.iid;
                const fieldKey = row.dataset.fieldKey;
                const val = getVal(iid, fieldKey);
                const photoData = getVal(iid, fieldKey + '_photo');
                const required = !!(val && val !== '' && val !== 'Да' && val !== 'Не требуется' && !photoData);
                if (required) list.push({ el: row, focus: null });
            });
            return list;
        }
        function countUnfilled() { return getUnfilledElements().length; }
        function updateFindBadge() {
            const badge = document.getElementById('findBadge');
            if (!badge) return;
            const n = countUnfilled();
            if (n > 0) { badge.textContent = n; badge.style.display = 'inline-block'; }
            else { badge.style.display = 'none'; }
        }
        function expandCollapsedForRow(row) {
            let parent = row.parentElement;
            while (parent) {
                if (parent.classList && parent.classList.contains('sec-body') && parent.classList.contains('collapsed')) {
                    parent.classList.remove('collapsed');
                    const h = parent.previousElementSibling;
                    if (h) { const ic = h.querySelector('.sec-toggle-icon'); if (ic) ic.classList.remove('collapsed'); }
                }
                parent = parent.parentElement;
            }
        }
        function findAndScrollToUnfilled() {
            document.querySelectorAll('.frow.unfilled-highlight,.field.unfilled-highlight,.field-row.unfilled-highlight').forEach(el => el.classList.remove('unfilled-highlight'));
            if (!STATE.general.type) {
                showToast('⚠️ Сначала выберите тип электровоза');
                const ts = document.querySelector('#generalGrid select');
                if (ts) { ts.focus(); ts.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
                return;
            }
            const list = getUnfilledElements();
            if (list.length === 0) { showToast('✅ Все данные заполнены!'); updateFindBadge(); return; }
            const { el, focus } = list[0];
            expandCollapsedForRow(el);
            requestAnimationFrame(() => {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.classList.add('unfilled-highlight');
                setTimeout(() => { if (focus && !focus.disabled) { try { focus.focus({ preventScroll: true }); } catch (e) {} } }, 450);
                setTimeout(() => { el.classList.remove('unfilled-highlight'); }, 4000);
            });
            const rem = list.length;
            if (rem > 1) showToast(`Переход к незаполненному полю. Осталось: ${rem - 1}`);
            else showToast('Переход к последнему незаполненному полю');
        }

        function init() {
            const hasAuth = checkAuth();
            if (!hasAuth) {
                document.getElementById('loginModal').style.display = 'flex';
            } else {
                showContinueDialogOrStart();
            }

            document.getElementById('loginBtn').onclick = function() {
                const login = document.getElementById('loginInput').value.trim();
                const password = document.getElementById('passwordInput').value.trim();
                const error = document.getElementById('loginError');
                if (!login || !password) { error.textContent = 'Заполните все поля';
                    error.classList.add('show'); return; }
                if (doLogin(login, password)) {
                    error.classList.remove('show');
                    showContinueDialogOrStart();
                } else {
                    error.textContent = 'Неверный логин или пароль';
                    error.classList.add('show');
                }
            };
            document.getElementById('loginInput').onkeypress = function(e) { if (e.key === 'Enter') document.getElementById(
                    'loginBtn').click(); };
            document.getElementById('passwordInput').onkeypress = function(e) { if (e.key === 'Enter') document.getElementById(
                    'loginBtn').click(); };
            document.getElementById('logoutBtn').onclick = doLogout;

            document.getElementById('continueBtn').onclick = function() {
                if (localStorage.getItem(LS_KEY) !== null) {
                    loadState();
                    startApp(false);
                } else {
                    startApp(true);
                }
            };
            document.getElementById('newBtn').onclick = function() {
                fullClearState();
                startApp(true);
            };

            document.getElementById('btnSave').onclick = () => saveState();
            document.getElementById('btnSaveHtml').onclick = saveAsHtmlFile;
            document.getElementById('btnExport').onclick = exportWithPhotos;
            document.getElementById('btnExportJson').onclick = exportJson;
            document.getElementById('btnImportJson').onclick = importJson;
            document.getElementById('jsonFileInput').onchange = function(e) {
                if (e.target.files && e.target.files[0]) { handleJsonFile(e.target.files[0]); e.target.value = ''; }
            };
            document.getElementById('btnFindUnfilled').onclick = findAndScrollToUnfilled;
            document.getElementById('btnReset').onclick = () => {
                if (confirm('Очистить все данные чек-листа? Это действие необратимо.')) {
                    fullClearState();
                    renderGeneral();
                    renderEquip();
                    showToast('Все данные очищены');
                }
            };

            const scrollBtn = document.getElementById('scrollTopBtn');
            window.addEventListener('scroll', function() {
                if (window.scrollY > 300) scrollBtn.classList.add('visible');
                else scrollBtn.classList.remove('visible');
            });
            scrollBtn.addEventListener('click', function() { window.scrollTo({ top: 0, behavior: 'smooth' }); });

            window.addEventListener('beforeunload', function() { saveState(true); });
            setInterval(() => saveState(true), 20000);

            initThemeSwitch();
        }

        window.__checklistForceStart=window.__checklistForceStart||{};
window.__checklistForceStart.tt=function(){
  const auth=window.__CABINET_AUTH__;
  const login=document.getElementById('loginModal');
  if(!auth||!auth.userId||!auth.role){
   if(login)login.style.display='flex';
   return;
  }
  if(!checkAuth())return;
  if(login)login.style.display='none';
  const root=document.getElementById('generalGrid');
  const dialog=document.getElementById('continueDialog');
  const dialogVisible=!!(dialog&&getComputedStyle(dialog).display!=='none');
  const formRendered=!!(root&&root.children.length>0);
  // Повторный вход в уже загруженный модуль: восстанавливаем запуск,
  // если предыдущая инициализация оставила пустую форму.
  if(!dialogShown||(!formRendered&&!dialogVisible)){
   dialogShown=false;
   showContinueDialogOrStart();
  }
 };
/* Настройки встроенной формы из конструктора разработчика. */
function __applyNativeChecklistEditorConfig(){
 const config=window.__NATIVE_CHECKLIST_EDITOR_CONFIG__;
 if(!config||config.mode!=='tt'||!Array.isArray(EQUIPMENT))return;
 const overrides=Array.isArray(config.fieldOverrides)?config.fieldOverrides:[];
 EQUIPMENT.forEach(eq=>{
  const eqTitle=(config.equipmentOverrides||[]).find(x=>x.equipmentId===eq.id);
  if(eqTitle&&eqTitle.title)eq.title=eqTitle.title;
  const applyOverride=(target,field)=>{const item=overrides.find(x=>x.equipmentId===target.id&&x.key===field.key);if(!item)return;if(typeof item.label==='string'&&item.label.trim())field.label=item.label.trim();if(typeof item.hint==='string')field.hint=item.hint;if(Array.isArray(item.options)&&item.options.length)field.options=item.options.slice();if(Array.isArray(item.ok))field.ok=item.ok.slice();if(typeof item.calc==='boolean')field.calc=item.calc;field.hidden=item.hidden===true;if(item.photo==='never')field.photo=false;else if(item.photo==='always'||item.photo==='deviation')field.photo=true;};
  if(!Array.isArray(eq.fields)&&typeof eq.getFields==='function'&&!eq.__nativeGetFieldsWrapped){const original=eq.getFields.bind(eq);eq.getFields=function(){const fields=original.apply(this,arguments)||[];fields.forEach(field=>applyOverride(eq,field));const order=new Map(overrides.filter(x=>x.equipmentId===eq.id&&Number.isFinite(Number(x.order))).map(x=>[x.key,Number(x.order)]));if(order.size)fields.sort((left,right)=>(order.has(left.key)?order.get(left.key):Number.MAX_SAFE_INTEGER)-(order.has(right.key)?order.get(right.key):Number.MAX_SAFE_INTEGER));return fields;};eq.__nativeGetFieldsWrapped=true;}
  (eq.fields||[]).forEach(field=>applyOverride(eq,field));
  const order=new Map(overrides.filter(x=>x.equipmentId===eq.id&&Number.isFinite(Number(x.order))).map(x=>[x.key,Number(x.order)]));
  if(order.size&&eq.fields)eq.fields.sort((left,right)=>(order.has(left.key)?order.get(left.key):Number.MAX_SAFE_INTEGER)-(order.has(right.key)?order.get(right.key):Number.MAX_SAFE_INTEGER));
 });
}
const __nativeBuildEquipmentOriginal=buildEquipment;
buildEquipment=function(){
 const result=__nativeBuildEquipmentOriginal.apply(this,arguments);
 __applyNativeChecklistEditorConfig();
 return result;
};
const __nativeChecklistEditorApi={mode:'tt',apply:__applyNativeChecklistEditorConfig,getSchemaForType:(type)=>{buildEquipment(type||LOCOMOTIVE_TYPES[0]||Object.keys(LOCOMOTIVE_DATA)[0]);return __nativeChecklistEditorApi.getSchema();},getSchema:()=>EQUIPMENT.map(eq=>({id:eq.id,title:eq.title,fields:(eq.fields||(eq.getFields?eq.getFields({}):[])).map(f=>({key:f.key,label:f.label,type:f.type||'select',options:(f.options||[]).slice(),ok:(f.ok||[]).slice(),calc:f.calc!==false,photo:!!f.photo,hidden:f.hidden===true,hint:f.hint||''}))}))};
window.__NATIVE_CHECKLIST_EDITORS__=window.__NATIVE_CHECKLIST_EDITORS__||{};window.__NATIVE_CHECKLIST_EDITORS__['tt']=__nativeChecklistEditorApi;window.__NATIVE_CHECKLIST_EDITOR__=__nativeChecklistEditorApi;
__applyNativeChecklistEditorConfig();
init();
window.__checklistActivate=window.__checklistActivate||{};
window.__checklistActivate.tt=function(){window.saveState=saveState;window.__psLight=__psLight;window.__psCollect=__psCollect;window.__psSync=__psSync;window.__psReady=__psReady;};
window.__checklistActivate.tt();
})();
