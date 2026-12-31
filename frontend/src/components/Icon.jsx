// small line drawings, so no icon library has to be downloaded
const PATHS = {
  upload: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 17v-6M9.5 13.5L12 11l2.5 2.5',
  score: 'M4 18a8 8 0 1 1 16 0M12 18l4-5',
  gap: 'M12 3a9 9 0 1 0 9 9M16 3.9a9 9 0 0 1 4.1 4.1M8 12h8',
  check: 'M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M9 3h6v3H9zM9 14l2 2 4-4',
  idea: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  coach: 'M4 5h16v11H10l-4 4v-4H4zM8 10h.01M12 10h.01M16 10h.01',
}

export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
