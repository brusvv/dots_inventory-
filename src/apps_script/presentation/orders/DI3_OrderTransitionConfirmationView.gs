/** Presentation-only confirmation text for order status transitions. */
function di3GetOrderTransitionConfirmationText_(order, nextStatus, effectiveAt) {
  order = order || {};
  var action = "Статус заказа изменится с «" + String(order.status || "неизвестен") + "» на «" + String(nextStatus || "") + "».";
  var effect = "";
  if (nextStatus === DI3_ORDER_STATUS.IN_TRANSIT) {
    effect = "Будут созданы складские движения расхода: позиции заказа спишутся со склада, FIFO-распределения и себестоимость будут пересчитаны.";
  } else if (nextStatus === DI3_ORDER_STATUS.RETURNED) {
    effect = "Будет принят фактический возврат: создадутся складские движения прихода и FIFO-партии, после чего пересчитаются FIFO и себестоимость.";
  } else if (nextStatus === DI3_ORDER_STATUS.COMPLETED) {
    effect = "Изменится только статус заказа. Складское списание уже произошло при переходе в «В пути» и повторяться не будет.";
  } else if (nextStatus === DI3_ORDER_STATUS.RETURNING) {
    effect = "Изменится только статус заказа. Фактическое поступление товара на склад выполняется отдельной командой «Принять возврат».";
  } else if (nextStatus === DI3_ORDER_STATUS.CANCELLED) {
    effect = "Заказ будет отменён. Отмена разрешена только до отправки и не создаёт складских движений.";
  }
  var when = effectiveAt instanceof Date && !isNaN(effectiveAt.getTime())
    ? Utilities.formatDate(effectiveAt, di3GetConfiguredTimeZone(), "dd.MM.yyyy HH:mm")
    : (effectiveAt ? String(effectiveAt) : "текущими датой и временем");
  return action + "\n\n" + effect + "\n\nДата перехода: " + when + ".\n\nПродолжить?";
}
