import { MinusIcon, PlusIcon, TrashIcon } from './Icons'

export default function QuantityStepper({ qty, max, label, onIncrement, onDecrement, size = 'md' }) {
  const atMax = qty >= max
  const willRemove = qty === 1

  return (
    <div className={`stepper stepper-${size}`} role="group" aria-label={`Quantity for ${label}`}>
      <button
        type="button"
        className={`stepper-btn ${willRemove ? 'is-remove' : ''}`}
        onClick={onDecrement}
        aria-label={willRemove ? `Remove ${label} from cart` : `Decrease quantity of ${label}`}
        title={willRemove ? 'Remove' : 'Decrease'}
      >
        {willRemove ? <TrashIcon width={15} height={15} /> : <MinusIcon width={15} height={15} />}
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
