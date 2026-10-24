import { MinusIcon, PlusIcon, TrashIcon } from './Icons'

export default function QuantityStepper({
  qty,
  max,
  label,
  onIncrement,
  onDecrement,
  size = 'md',
}) {
  const atMax = qty >= max
  return (
    <div
      className={`stepper stepper-${size}`}
      role="group"
      aria-label={`Quantity for ${label}`}
    >
      <button
        type="button"
        className={`stepper-btn ${qty === 1 ? 'is-remove' : ''}`}
        onClick={onDecrement}
        aria-label={qty === 1 ? `Remove ${label} from cart` : `Decrease quantity of ${label}`}
        title={qty === 1 ? 'Remove' : 'Decrease'}
      >
        {qty === 1 ? <TrashIcon width={15} height={15} /> : <MinusIcon width={15} height={15} />}
      </button>
      <span className="stepper-value" aria-live="polite">
        {qty}
      </span>
      <button
        type="button"
        className="stepper-btn"
        onClick={onIncrement}
        disabled={atMax}
        aria-label={`Increase quantity of ${label}`}
        title={atMax ? `Max ${max} per order` : 'Increase'}
      >
        <PlusIcon width={15} height={15} />
      </button>
    </div>
  )
}
