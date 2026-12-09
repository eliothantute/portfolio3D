#!/usr/bin/env python3
"""Build a lightweight, stylized GLB interpretation of the supplied marble statue."""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes
from trimesh.visual.material import PBRMaterial
from trimesh.visual.texture import TextureVisuals


Y_MIN = -1.7
Y_MAX = 1.55
GRID_STEP = 0.02
MODEL_BOUNDS = ((-1.45, 1.45), (Y_MIN, Y_MAX), (-0.65, 0.7))
SMOOTHING = 0.095


def ellipsoid_distance(x: np.ndarray, y: np.ndarray, z: np.ndarray,
                       center: tuple[float, float, float],
                       radii: tuple[float, float, float]) -> np.ndarray:
    cx, cy, cz = center
    rx, ry, rz = radii
    q = np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2)
    return (q - 1.0) * min(radii)


def segment_distance(x: np.ndarray, y: np.ndarray, z: np.ndarray,
                     start: tuple[float, float, float],
                     end: tuple[float, float, float],
                     start_radius: float, end_radius: float,
                     flat_end: bool = False) -> np.ndarray:
    a = np.asarray(start, dtype=np.float32)
    direction = np.asarray(end, dtype=np.float32) - a
    length_squared = float(np.dot(direction, direction))
    length = float(np.sqrt(length_squared))
    dx, dy, dz = x - a[0], y - a[1], z - a[2]
    raw_t = (dx * direction[0] + dy * direction[1] + dz * direction[2]) / length_squared
    t = np.clip(raw_t, 0.0, 1.0)
    distance = np.sqrt(
        (dx - direction[0] * t) ** 2
        + (dy - direction[1] * t) ** 2
        + (dz - direction[2] * t) ** 2
    ) - (start_radius + (end_radius - start_radius) * t)
    if flat_end:
        distance = np.maximum(distance, (raw_t - 1.0) * length)
    return distance


def smooth_union(a: np.ndarray, b: np.ndarray, radius: float = SMOOTHING) -> np.ndarray:
    h = np.maximum(radius - np.abs(a - b), 0.0) / radius
    return np.minimum(a, b) - h * h * radius * 0.25


def make_marble_texture(size: int = 768) -> Image.Image:
    rng = np.random.default_rng(42)
    theta = np.linspace(0.0, 2.0 * np.pi, size, endpoint=False, dtype=np.float32)
    height = np.linspace(0.0, 2.0 * np.pi, size, dtype=np.float32)
    u, v = np.meshgrid(theta, height)

    distortion = (
        0.9 * np.sin(v * 1.7 + np.sin(u * 2.1))
        + 0.38 * np.sin(v * 4.6 + u * 1.4)
        + 0.14 * np.sin(v * 8.0 - u * 2.2)
    )
    veins = np.exp(-((np.sin(u * 7.5 + distortion) / 0.06) ** 2))
    cloud = gaussian_filter(rng.normal(0.0, 1.0, (size, size)), sigma=(16, 9), mode=("nearest", "wrap"))
    fine = gaussian_filter(rng.normal(0.0, 1.0, (size, size)), sigma=(2, 1), mode=("nearest", "wrap"))
    value = np.clip(240.0 - veins * 4.0 + cloud * 1.8 + fine * 0.8, 218, 250)
    rgb = np.stack((value, value * 0.995, value * 0.98), axis=-1).astype(np.uint8)
    return Image.fromarray(rgb)


def make_material(texture: Image.Image) -> PBRMaterial:
    return PBRMaterial(
        name="Soft ivory marble",
        baseColorFactor=[255, 255, 255, 255],
        baseColorTexture=texture,
        metallicFactor=0.0,
        roughnessFactor=0.58,
    )


def attach_marble(mesh: trimesh.Trimesh, material: PBRMaterial) -> trimesh.Trimesh:
    vertices = mesh.vertices
    u = np.mod(np.arctan2(vertices[:, 2], vertices[:, 0]) / (2.0 * np.pi) + 0.5, 1.0)
    v = np.clip((vertices[:, 1] - Y_MIN) / (Y_MAX - Y_MIN), 0.0, 1.0)
    mesh.visual = TextureVisuals(uv=np.column_stack((u, v)), material=material)
    return mesh


def make_tube(points: np.ndarray, radius: float, sections: int = 8) -> trimesh.Trimesh:
    points = np.asarray(points, dtype=np.float32)
    tangents = np.gradient(points, axis=0)
    tangents /= np.maximum(np.linalg.norm(tangents, axis=1, keepdims=True), 1e-8)
    reference = np.tile(np.array([0.0, 0.0, 1.0], dtype=np.float32), (len(points), 1))
    parallel = np.abs(np.sum(tangents * reference, axis=1)) > 0.92
    reference[parallel] = np.array([0.0, 1.0, 0.0], dtype=np.float32)
    normals = np.cross(tangents, reference)
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-8)
    binormals = np.cross(tangents, normals)

    angles = np.linspace(0.0, 2.0 * np.pi, sections, endpoint=False, dtype=np.float32)
    rings = (
        points[:, None, :]
        + radius * np.cos(angles)[None, :, None] * normals[:, None, :]
        + radius * np.sin(angles)[None, :, None] * binormals[:, None, :]
    )
    vertices = rings.reshape((-1, 3))
    faces: list[list[int]] = []
    for i in range(len(points) - 1):
        for j in range(sections):
            a = i * sections + j
            b = i * sections + (j + 1) % sections
            c = (i + 1) * sections + (j + 1) % sections
            d = (i + 1) * sections + j
            faces.extend(([a, b, d], [b, c, d]))
    return trimesh.Trimesh(vertices=vertices, faces=np.asarray(faces), process=True)


def make_ellipsoid(center: tuple[float, float, float],
                   radii: tuple[float, float, float],
                   subdivisions: int = 2) -> trimesh.Trimesh:
    mesh = trimesh.creation.icosphere(subdivisions=subdivisions, radius=1.0)
    mesh.vertices *= np.asarray(radii)
    mesh.vertices += np.asarray(center)
    return mesh


def build_body(material: PBRMaterial) -> trimesh.Trimesh:
    axes = [
        np.arange(low, high + GRID_STEP * 0.5, GRID_STEP, dtype=np.float32)
        for low, high in MODEL_BOUNDS
    ]
    x, y, z = np.meshgrid(*axes, indexing="ij")
    field = np.full(x.shape, 4.0, dtype=np.float32)

    ellipsoids = [
        ((0.0, 0.31, 0.0), (0.54, 0.43, 0.31)),   # chest
        ((-0.22, 0.34, 0.245), (0.285, 0.19, 0.13)), # pectorals
        ((0.22, 0.34, 0.245), (0.285, 0.19, 0.13)),
        ((0.0, -0.06, 0.0), (0.43, 0.47, 0.26)),  # abdomen
        ((-0.115, -0.04, 0.195), (0.13, 0.15, 0.085)), # abdominal planes
        ((0.115, -0.04, 0.195), (0.13, 0.15, 0.085)),
        ((-0.105, -0.27, 0.185), (0.12, 0.14, 0.075)),
        ((0.105, -0.27, 0.185), (0.12, 0.14, 0.075)),
        ((0.0, -0.48, 0.0), (0.39, 0.34, 0.27)), # pelvis
        ((-0.25, 0.43, 0.0), (0.31, 0.24, 0.27)),
        ((0.25, 0.43, 0.0), (0.31, 0.24, 0.27)),
        ((0.0, 0.72, 0.0), (0.15, 0.24, 0.15)), # neck
        ((0.0, 1.02, 0.015), (0.22, 0.28, 0.22)), # head
        ((0.0, 0.86, 0.065), (0.17, 0.17, 0.19)), # jaw
        ((0.0, 1.28, -0.015), (0.24, 0.15, 0.22)), # hair cap
        ((0.0, 1.025, 0.255), (0.062, 0.105, 0.10)), # nose
        ((-0.22, 1.025, 0.0), (0.055, 0.08, 0.065)),
        ((0.22, 1.025, 0.0), (0.055, 0.08, 0.065)),
        ((-0.19, -0.98, 0.0), (0.205, 0.49, 0.225)), # thighs
        ((0.19, -0.98, 0.0), (0.205, 0.49, 0.225)),
        ((-0.19, -1.32, 0.035), (0.14, 0.30, 0.155)), # calves
        ((0.19, -1.32, 0.035), (0.14, 0.30, 0.155)),
        ((-0.19, -1.49, 0.15), (0.17, 0.095, 0.27)), # feet
        ((0.19, -1.49, 0.15), (0.17, 0.095, 0.27)),
    ]
    for center, radii in ellipsoids:
        field = smooth_union(field, ellipsoid_distance(x, y, z, center, radii))

    segments = [
        ((0.48, 0.43, 0.0), (0.88, 0.55, 0.0), 0.165, 0.135, False),
        ((0.88, 0.55, 0.0), (1.11, 0.88, 0.025), 0.125, 0.09, True),
        ((-0.48, 0.43, 0.0), (-0.83, 0.10, 0.02), 0.165, 0.13, False),
        ((-0.83, 0.10, 0.02), (-1.08, 0.39, 0.04), 0.12, 0.09, True),
        ((-0.18, -0.91, 0.0), (-0.18, -1.40, 0.02), 0.16, 0.11, False),
        ((0.18, -0.91, 0.0), (0.18, -1.40, 0.02), 0.16, 0.11, False),
    ]
    for start, end, r0, r1, flat_end in segments:
        field = smooth_union(
            field,
            segment_distance(x, y, z, start, end, r0, r1, flat_end=flat_end),
        )

    vertices, faces, _, _ = marching_cubes(
        field,
        level=0.0,
        spacing=(GRID_STEP, GRID_STEP, GRID_STEP),
        gradient_direction="descent",
    )
    origin = np.array([axis[0] for axis in axes], dtype=np.float32)
    body = trimesh.Trimesh(
        vertices=vertices + origin,
        faces=faces,
        process=True,
    )
    body.fix_normals()
    return attach_marble(body, material)


def make_drapery(material: PBRMaterial) -> trimesh.Trimesh:
    across, down = 30, 54
    vertices = []
    for j in range(down + 1):
        v = j / down
        for i in range(across + 1):
            u = i / across
            fold = np.sin(u * 7.0 * np.pi + 0.35 * np.sin(v * 3.0)) * (0.047 + 0.015 * v)
            x = -0.29 - 0.39 * u + 0.025 * np.sin(v * 5.0 + u * 2.0)
            y = -0.46 - 1.02 * v + 0.025 * np.sin(u * 5.0 * np.pi)
            z = 0.205 + fold + 0.035 * np.sin(v * np.pi)
            vertices.append((x, y, z))

    faces = []
    stride = across + 1
    for j in range(down):
        for i in range(across):
            a = j * stride + i
            b = a + 1
            c = a + stride + 1
            d = a + stride
            faces.extend(([a, b, d], [b, c, d]))
    cloth = trimesh.Trimesh(vertices=np.asarray(vertices), faces=np.asarray(faces), process=True)
    return attach_marble(cloth, material)


def add_details(scene: trimesh.Scene, material: PBRMaterial) -> None:
    band_angles = np.linspace(0.0, 2.0 * np.pi, 96, endpoint=True)
    band_points = np.column_stack((
        0.225 * np.cos(band_angles),
        1.205 + 0.018 * np.cos(band_angles),
        0.215 * np.sin(band_angles),
    ))
    scene.add_geometry(
        attach_marble(make_tube(band_points, 0.025, sections=10), material),
        geom_name="carved_headband",
    )

    for x, side in ((-0.083, -1.0), (0.083, 1.0)):
        eye = make_ellipsoid((x, 1.065, 0.218), (0.047, 0.021, 0.019), subdivisions=2)
        scene.add_geometry(attach_marble(eye, material), geom_name=f"blank_eye_{side:+.0f}")
        brow_t = np.linspace(0.0, 1.0, 16)
        brow_points = np.column_stack((
            x + side * (brow_t - 0.5) * 0.12,
            1.115 + 0.025 * np.sin(np.pi * brow_t),
            0.207 + 0.018 * np.sin(np.pi * brow_t),
        ))
        scene.add_geometry(
            attach_marble(make_tube(brow_points, 0.012, sections=6), material),
            geom_name=f"eyebrow_{side:+.0f}",
        )

    lip_t = np.linspace(0.0, 1.0, 18)
    lip_points = np.column_stack((
        (lip_t - 0.5) * 0.095,
        0.918 + 0.012 * np.sin(2.0 * np.pi * lip_t),
        np.full_like(lip_t, 0.239),
    ))
    scene.add_geometry(
        attach_marble(make_tube(lip_points, 0.009, sections=6), material),
        geom_name="sculpted_lips",
    )

    curl_index = 0
    for x in np.linspace(-0.17, 0.17, 7):
        for z in np.linspace(-0.14, 0.13, 6):
            dome = 1.0 - (x / 0.24) ** 2 - (z / 0.22) ** 2
            if dome < 0.22:
                continue
            center_y = 1.28 + 0.15 * np.sqrt(dome) + 0.012
            angle = np.linspace(0.0, 2.5 * np.pi, 22)
            curl_points = np.column_stack((
                x + 0.026 * np.cos(angle),
                center_y + 0.012 * np.sin(angle * 0.72),
                z + 0.026 * np.sin(angle),
            ))
            scene.add_geometry(
                attach_marble(make_tube(curl_points, 0.009, sections=6), material),
                geom_name=f"hair_curl_{curl_index:02d}",
            )
            curl_index += 1


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "output",
        nargs="?",
        default="public/models/youth-binding-his-hair.glb",
        help="Path for the generated GLB file",
    )
    args = parser.parse_args()
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)

    material = make_material(make_marble_texture())
    scene = trimesh.Scene()
    scene.add_geometry(build_body(material), geom_name="sculpted_figure")
    scene.add_geometry(make_drapery(material), geom_name="flowing_drapery")
    add_details(scene, material)

    output.write_bytes(trimesh.exchange.gltf.export_glb(scene))
    print(f"Wrote {output} ({output.stat().st_size / 1024:.0f} KB)")
    print(f"Bounds: {scene.bounds.tolist()}")


if __name__ == "__main__":
    main()
