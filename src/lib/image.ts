// Shrinks phone photos before upload: a 12 MP JPEG becomes ~300 KB, which matters on one bar of signal.

export interface CompressedImage {
	blob: Blob;
	width: number;
	height: number;
}

export async function compressImage(
	file: Blob,
	maxDim = 1600,
	quality = 0.82
): Promise<CompressedImage> {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
	const width = Math.round(bitmap.width * scale);
	const height = Math.round(bitmap.height * scale);
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas not supported');
	ctx.drawImage(bitmap, 0, 0, width, height);
	bitmap.close();
	const blob = await new Promise<Blob | null>((resolve) =>
		canvas.toBlob(resolve, 'image/jpeg', quality)
	);
	if (!blob) throw new Error('Could not encode photo');
	return { blob, width, height };
}

/** Falls back to the original file if the browser cannot decode it (e.g. HEIC on desktop). */
export async function compressOrOriginal(
	file: File
): Promise<CompressedImage | { blob: File; width: null; height: null }> {
	try {
		return await compressImage(file);
	} catch {
		return { blob: file, width: null, height: null };
	}
}
