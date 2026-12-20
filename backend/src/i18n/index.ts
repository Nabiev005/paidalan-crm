import type { Request } from 'express';

export type Lang = 'ky' | 'ru';

const ky = {
  'auth.invalidCredentials': 'Логин же сырсөз туура эмес',
  'auth.locked': 'Аккаунт убактылуу бөгөттөлдү. {minutes} мүнөттөн кийин кайра аракет кылыңыз',
  'auth.unauthorized': 'Системага кириңиз',
  'auth.forbidden': 'Бул аракетке укугуңуз жок',
  'auth.tokenInvalid': 'Сессия бүттү, кайра кириңиз',
  'auth.userInactive': 'Аккаунт өчүрүлгөн',
  'auth.wrongPassword': 'Учурдагы сырсөз туура эмес',
  'common.notFound': 'Табылган жок',
  'common.duplicate': 'Мындай жазуу мурунтан бар ({field})',
  'common.internal': 'Ички ката кетти. Кайра аракет кылыңыз',
  'common.validation': 'Маалымат туура эмес толтурулду',
  'common.tooManyRequests': 'Өтө көп сурам. Бир аздан кийин кайра аракет кылыңыз',
  'common.inUse': 'Бул жазуу колдонулуп жатат, өчүрүүгө болбойт',
  'client.duplicatePhone': 'Бул номер менен кардар мурунтан катталган: {name} ({owner})',
  'client.purchaseRequired': '«{stage}» кадамына өткөрүү үчүн сатып алган ноутбукту жазыңыз',
  'client.lostReasonRequired': 'Баш тартуунун себебин жазыңыз',
  'client.notAssignable': 'Тандалган кызматкер сатуучу эмес же өчүрүлгөн',
  'client.alreadyTaken': 'Бул кардар башка сатуучуга бекитилген',
  'client.refuseTextRequired': 'Кардар эмне үчүн баш тартканын жазыңыз',
  'cash.alreadyOpen': 'Сменаңыз ачык турат. Адегенде аны жабыңыз',
  'cash.notOpen': 'Сменаңыз ачылган эмес. Адегенде сменаны ачыңыз',
  'shift.required': 'Адегенде сменаны ачыңыз. Смена ачылмайынча эч нерсе өзгөртүүгө болбойт',
  'cash.noteRequired': 'Акча дал келген жок. Айырманын себебин жазыңыз',
  'cash.shiftClosed': 'Смена жабылган, анын жазууларын өзгөртүүгө болбойт',
  'cash.notEnough': 'Кассада мынча накталай акча жок. Азыр кассада: {amount}',
  'field.required': '«{field}» талаасы милдеттүү',
  'field.invalid': '«{field}» талаасынын мааниси туура эмес',
  'stage.lastOPEN': 'Жок дегенде бир иштелүүчү (ачык) кадам калышы керек',
  'stage.lastWON': 'Жок дегенде бир «Сатылды» түрүндөгү кадам калышы керек',
  'stage.lastLOST': 'Жок дегенде бир «Баш тартты» түрүндөгү кадам калышы керек',
  'stage.hasClients': 'Бул кадамда {count} кардар бар. Адегенде аларды башка кадамга көчүрүңүз',
  'pipeline.last': 'Жок дегенде бир активдүү сатуу жолу калышы керек',
  'pipeline.hasClients': 'Бул сатуу жолунда {count} кардар бар. Адегенде аларды башка сатуу жолуна көчүрүңүз',
  'user.cannotDisableSelf': 'Өзүңүздүн аккаунтуңузду өчүрө албайсыз',
  'user.lastAdmin': 'Бул системадагы акыркы админ. Адегенде башка кызматкерди админ кылыңыз',
  'user.ownerProtected': 'Башкы админдин аккаунтун өзүнөн башка эч ким өзгөртө албайт',
  'user.transferSame': 'Кардарларды ошол эле кызматкерге өткөрүүгө болбойт',
  'v.required': 'Милдеттүү талаа',
  'v.invalidType': 'Туура эмес маани',
  'v.tooSmall': 'Маани өтө кичине (минимум {min})',
  'v.tooBig': 'Маани өтө чоң (максимум {max})',
  'v.tooShort': 'Өтө кыска (кеминде {min} белги)',
  'v.tooLong': 'Өтө узун (эң көп {max} белги)',
  'v.invalidEnum': 'Тизмеден тандаңыз',
  'v.invalid': 'Туура эмес маани',
  'v.phone': 'Телефон номери туура эмес (мисалы +996700123456)',
  'v.date': 'Күнү туура эмес',
  'v.username': 'Логин латын тамгалары, цифралар, «.», «_» гана',
  'auth.googleDisabled': 'Google менен кирүү жөндөлгөн эмес',
  'auth.googleInvalid': 'Google аккаунтун текшерүү ишке ашкан жок. Кайра аракет кылыңыз',
  'auth.googleNotInvited': '{email} дареги системада катталган эмес. Админден сизди кошуп коюуну сураныңыз',
  'v.email': 'Email туура эмес',
  'v.passwordOrEmail': "Сырсөз же Google email'ин жазыңыз",
} as const;

export type MessageKey = keyof typeof ky;

const ru: Record<MessageKey, string> = {
  'auth.invalidCredentials': 'Неверный логин или пароль',
  'auth.locked': 'Аккаунт временно заблокирован. Повторите через {minutes} мин.',
  'auth.unauthorized': 'Войдите в систему',
  'auth.forbidden': 'Недостаточно прав для этого действия',
  'auth.tokenInvalid': 'Сессия истекла, войдите снова',
  'auth.userInactive': 'Аккаунт отключён',
  'auth.wrongPassword': 'Текущий пароль неверен',
  'common.notFound': 'Не найдено',
  'common.duplicate': 'Такая запись уже существует ({field})',
  'common.internal': 'Внутренняя ошибка. Попробуйте ещё раз',
  'common.validation': 'Данные заполнены неверно',
  'common.tooManyRequests': 'Слишком много запросов. Попробуйте позже',
  'common.inUse': 'Запись используется, удалить нельзя',
  'client.duplicatePhone': 'Клиент с этим номером уже есть: {name} ({owner})',
  'client.purchaseRequired': 'Чтобы перевести в этап «{stage}», укажите купленный ноутбук',
  'client.lostReasonRequired': 'Укажите причину отказа',
  'client.notAssignable': 'Выбранный сотрудник не продавец или отключён',
  'client.alreadyTaken': 'Клиент уже закреплён за другим продавцом',
  'client.refuseTextRequired': 'Укажите, почему клиент отказался',
  'cash.alreadyOpen': 'Ваша смена уже открыта. Сначала закройте её',
  'cash.notOpen': 'Ваша смена не открыта. Сначала откройте смену',
  'shift.required': 'Сначала откройте смену. Пока смена закрыта, ничего изменить нельзя',
  'cash.noteRequired': 'Сумма не сошлась. Укажите причину расхождения',
  'cash.shiftClosed': 'Смена закрыта, её записи менять нельзя',
  'cash.notEnough': 'В кассе нет столько наличных. Сейчас в кассе: {amount}',
  'field.required': 'Поле «{field}» обязательно',
  'field.invalid': 'Неверное значение поля «{field}»',
  'stage.lastOPEN': 'Должен остаться хотя бы один рабочий (открытый) этап',
  'stage.lastWON': 'Должен остаться хотя бы один этап типа «Продано»',
  'stage.lastLOST': 'Должен остаться хотя бы один этап типа «Отказ»',
  'stage.hasClients': 'В этом этапе {count} клиентов. Сначала перенесите их в другой этап',
  'pipeline.last': 'Должна остаться хотя бы одна активная воронка',
  'pipeline.hasClients': 'В этой воронке {count} клиентов. Сначала перенесите их в другую воронку',
  'user.cannotDisableSelf': 'Нельзя отключить собственный аккаунт',
  'user.lastAdmin': 'Это последний администратор в системе. Сначала назначьте администратором другого сотрудника',
  'user.ownerProtected': 'Аккаунт главного администратора может изменить только он сам',
  'user.transferSame': 'Нельзя передать клиентов тому же сотруднику',
  'v.required': 'Обязательное поле',
  'v.invalidType': 'Неверное значение',
  'v.tooSmall': 'Слишком маленькое значение (минимум {min})',
  'v.tooBig': 'Слишком большое значение (максимум {max})',
  'v.tooShort': 'Слишком коротко (минимум {min} симв.)',
  'v.tooLong': 'Слишком длинно (максимум {max} симв.)',
  'v.invalidEnum': 'Выберите из списка',
  'v.invalid': 'Неверное значение',
  'v.phone': 'Неверный номер телефона (например +996700123456)',
  'v.date': 'Неверная дата',
  'v.username': 'Логин: только латиница, цифры, «.», «_»',
  'auth.googleDisabled': 'Вход через Google не настроен',
  'auth.googleInvalid': 'Не удалось проверить аккаунт Google. Попробуйте ещё раз',
  'auth.googleNotInvited': 'Адрес {email} не зарегистрирован в системе. Попросите администратора добавить вас',
  'v.email': 'Неверный email',
  'v.passwordOrEmail': 'Укажите пароль или email Google',
};

const messages: Record<Lang, Record<MessageKey, string>> = { ky, ru };

export function isMessageKey(key: string): key is MessageKey {
  return key in ky;
}

export function t(lang: Lang, key: MessageKey, params: Record<string, string | number> = {}): string {
  let text: string = messages[lang][key] ?? messages.ky[key] ?? key;
  for (const [k, v] of Object.entries(params)) text = text.replace(`{${k}}`, String(v));
  return text;
}

/** Колдонуучунун тили Accept-Language башынан алынат (frontend аны ар дайым жөнөтөт) */
export function langOf(req: Request): Lang {
  const header = String(req.headers['accept-language'] ?? '').toLowerCase();
  return header.startsWith('ru') ? 'ru' : 'ky';
}
