type ProgressBarProps = {
  /** In percent, as the server sends it. */
  progress: number
}

/** The progress of an application, as a bar and as visible text. */
function ProgressBar({ progress }: ProgressBarProps) {
  return (
    <div className="progress">
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <span>{progress} %</span>
    </div>
  )
}

export default ProgressBar
