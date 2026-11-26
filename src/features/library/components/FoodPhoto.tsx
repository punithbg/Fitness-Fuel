import { useState } from 'react'
import images from '../../../data/foods/images.json'

const photographs: Record<
  string,
  {
    image: string
    source: string
    author: string
    license: string
    licenseUrl: string
    changes: string
  }
> = images

export function FoodPhoto({ foodId, name }: { foodId: string; name: string }) {
  const [failed, setFailed] = useState(false)
  const photo = photographs[foodId.replace(/^starter-food-v1-/, '')]
  if (!photo || failed) return null
  return (
    <a
      className="directory-food-photo"
      href={photo.image}
      target="_blank"
      rel="noreferrer"
      aria-label={`View ${name} photograph`}
    >
      <img
        src={photo.image}
        alt={`${name} reference photograph`}
        width={88}
        height={72}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    </a>
  )
}

export function FoodPhotoAttribution({ foodId }: { foodId: string }) {
  const photo = photographs[foodId.replace(/^starter-food-v1-/, '')]
  if (!photo) return <p>Preparation-matched photograph pending.</p>
  return (
    <p>
      Photo:{' '}
      <a href={photo.source} target="_blank" rel="noreferrer">
        {photo.author}
      </a>{' '}
      ·{' '}
      <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
        {photo.license}
      </a>
      . {photo.changes} Illustrative photograph, not the nutrient-analysis sample.
    </p>
  )
}
