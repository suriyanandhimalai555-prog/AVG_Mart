import React, { useState } from 'react'

// Category picture with a lettered fallback when there is no image or it fails to load.
const CatImage = ({ src, name = '', className = '', rounded = 'rounded-full' }) => {
  const [bad, setBad] = useState(false)
  if (!src || bad) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-lime-100 to-lime-200 text-lime-800 font-black uppercase ${rounded} ${className}`}>
        {name.trim().charAt(0) || '?'}
      </div>
    )
  }
  return <img src={src} alt={name} loading="lazy" onError={() => setBad(true)} className={`object-cover ${rounded} ${className}`} />
}
export default CatImage
