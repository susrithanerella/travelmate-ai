import type { GroupMember, GroupPhoto, TravelGroup } from '../types/travel';

/**
 * Extensible collaboration adapter contract.
 * In the prototype, `SimulatedGroupCollaborationService` stores updates in browser state
 * and simulates member check-ins and photo uploads.
 * In a later stage, implement this interface with WebSockets / Firestore real-time listeners
 * and Cloud Storage / S3 signed uploads without changing UI components.
 */
export interface GroupCollaborationAdapter {
  readonly mode: 'simulated' | 'realtime';
  generateInviteCode(destination: string): string;
  broadcastLocationToggle(
    groupId: string,
    memberName: string,
    enabled: boolean
  ): Promise<{ syncedAt: string }>;
  simulateCheckInMovement(
    group: TravelGroup,
    currentUserName: string
  ): GroupMember[];
  uploadPhoto(params: {
    file?: File;
    fallbackSampleUrl?: string;
    caption: string;
    dayLabel: string;
    uploadedBy: string;
  }): Promise<GroupPhoto>;
}

function readFileAsCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Image file was empty.'));
        return;
      }

      // Downscale large photos so localStorage prototype persistence stays responsive
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        if (scale >= 1) {
          resolve(result);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

class SimulatedGroupCollaborationService implements GroupCollaborationAdapter {
  readonly mode = 'simulated' as const;

  generateInviteCode(destination: string): string {
    const prefix =
      destination
        .replace(/[^a-zA-Z]/g, '')
        .toUpperCase()
        .slice(0, 3)
        .padEnd(3, 'X');
    const digits = Math.floor(1000 + Math.random() * 9000);
    return `TM-${prefix}-${digits}`;
  }

  async broadcastLocationToggle(
    _groupId: string,
    _memberName: string,
    _enabled: boolean
  ): Promise<{ syncedAt: string }> {
    return {
      syncedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }

  simulateCheckInMovement(
    group: TravelGroup,
    currentUserName: string
  ): GroupMember[] {
    const sampleStops =
      group.sharedItinerary.length > 0
        ? group.sharedItinerary.map((s) => s.location)
        : ['Central Square', 'Waterfront Pier', 'Market Hall', 'Old Town Viewpoint'];

    return group.members.map((member, index) => {
      if (!member.locationSharingEnabled) return member;
      // Gently nudge pin coordinates within safe 14%..86% map viewport
      const jitterX = ((index % 2 === 0 ? 1 : -1) * (4 + ((Date.now() + index * 17) % 9)));
      const jitterY = ((index % 3 === 0 ? -1 : 1) * (4 + ((Date.now() + index * 23) % 8)));
      const nextX = Math.min(86, Math.max(14, Math.round(member.mapX + jitterX)));
      const nextY = Math.min(84, Math.max(16, Math.round(member.mapY + jitterY)));
      const nextStop = sampleStops[(index + Math.floor(Date.now() / 1000)) % sampleStops.length];

      return {
        ...member,
        mapX: nextX,
        mapY: nextY,
        lat: Number((member.lat + jitterY * 0.0008).toFixed(4)),
        lng: Number((member.lng + jitterX * 0.0008).toFixed(4)),
        lastCheckIn:
          member.name === currentUserName
            ? `Live Check-in · ${nextStop}`
            : nextStop,
        lastUpdated: 'Just now (simulated)',
      };
    });
  }

  async uploadPhoto(params: {
    file?: File;
    fallbackSampleUrl?: string;
    caption: string;
    dayLabel: string;
    uploadedBy: string;
  }): Promise<GroupPhoto> {
    let imageUrl = params.fallbackSampleUrl || '';
    if (params.file) {
      imageUrl = await readFileAsCompressedDataUrl(params.file);
    }

    return {
      id: `photo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      imageUrl,
      caption: params.caption.trim() || 'Trip snapshot',
      uploadedBy: params.uploadedBy,
      dayLabel: params.dayLabel || 'Day 1',
      uploadedAt: new Date().toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
      }),
      isSimulatedSample: !params.file,
    };
  }
}

export const groupCollaborationService: GroupCollaborationAdapter =
  new SimulatedGroupCollaborationService();
