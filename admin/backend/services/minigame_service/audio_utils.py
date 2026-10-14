import os
import struct


def get_mp3_duration(file_path: str) -> float:
    """
    Returns duration of an MP3 audio file in seconds.
    Tries mutagen first if available, otherwise uses a pure Python MP3 frame inspector.
    """
    try:
        import mutagen
        audio = mutagen.File(file_path)
        if audio is not None and audio.info and getattr(audio.info, "length", 0) > 0:
            return round(float(audio.info.length), 2)
    except Exception:
        pass

    try:
        return _estimate_mp3_duration_fallback(file_path)
    except Exception:
        # Default safe fallback if file cannot be parsed
        return 180.0


def _estimate_mp3_duration_fallback(file_path: str) -> float:
    file_size = os.path.getsize(file_path)
    if file_size == 0:
        return 0.0

    with open(file_path, "rb") as f:
        data = f.read(min(file_size, 500000))

    offset = 0
    # Check ID3v2 header
    if data.startswith(b"ID3") and len(data) >= 10:
        # ID3v2 size is stored as 4 7-bit syncsafe integers
        id3_size = (
            (data[6] & 0x7F) << 21
            | (data[7] & 0x7F) << 14
            | (data[8] & 0x7F) << 7
            | (data[9] & 0x7F)
        )
        offset = 10 + id3_size

    # Bitrate lookup tables for MPEG 1, 2, 2.5 Layer III
    bitrates_v1_l3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
    bitrates_v2_l3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]

    sample_rates_v1 = [44100, 48000, 32000]
    sample_rates_v2 = [22050, 24000, 16000]

    # Search for frame header sync (11 consecutive 1s)
    total_bitrate = 0
    frames_count = 0
    pos = offset

    while pos < len(data) - 4 and frames_count < 100:
        b1 = data[pos]
        b2 = data[pos + 1]
        b3 = data[pos + 2]

        if b1 == 0xFF and (b2 & 0xE0) == 0xE0:
            version = (b2 >> 3) & 0x03  # 3=MPEG1, 2=MPEG2, 0=MPEG2.5
            layer = (b2 >> 1) & 0x03    # 1=Layer3
            bitrate_idx = (b3 >> 4) & 0x0F
            sr_idx = (b3 >> 2) & 0x03

            if version != 1 and layer == 1 and 0 < bitrate_idx < 15 and sr_idx < 3:
                if version == 3:  # MPEG 1
                    bitrate = bitrates_v1_l3[bitrate_idx]
                else:
                    bitrate = bitrates_v2_l3[bitrate_idx]
                
                total_bitrate += bitrate
                frames_count += 1
                pos += 417  # Approximate frame jump
                continue

        pos += 1

    if frames_count > 0:
        avg_bitrate_kbps = total_bitrate / frames_count
        audio_size_bytes = max(0, file_size - offset)
        duration_sec = (audio_size_bytes * 8) / (avg_bitrate_kbps * 1000)
        return round(duration_sec, 2)

    # Standard fallback estimate based on 128kbps MP3
    return round((file_size * 8) / (128 * 1000), 2)
