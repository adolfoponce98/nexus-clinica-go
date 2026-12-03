export function validatePatientImportFiles(files: File[]): void {
  if (!files.length || files.length > 3)
    throw new Error('Selecciona hasta 3 fotografías o un solo PDF.');
  if (
    files.some(
      (f) => !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(f.type),
    )
  )
    throw new Error('Solo se permiten fotografías JPG, PNG, WebP o un PDF.');
  if (files.some((f) => f.type === 'application/pdf') && files.length !== 1)
    throw new Error('Selecciona un solo PDF o hasta 3 fotografías, sin mezclarlos.');
  if (files.some((f) => f.size === 0 || f.size > 5 * 1024 * 1024))
    throw new Error('Cada archivo debe pesar entre 1 byte y 5 MB.');
  if (files.reduce((sum, f) => sum + f.size, 0) > 10 * 1024 * 1024)
    throw new Error('El total de archivos no debe superar 10 MB.');
}
