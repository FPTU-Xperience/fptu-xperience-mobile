import { apiFetch, toQuery } from '@/services/apiClient';
import type { UserActivityHistoryPage } from '@/types/api';

const ENDPOINT = '/api/users/me/activity-history';
const PAGE_SIZE = 100;
const MAX_TOTAL_PAGES = 1000;
const VERIFIED_STATUS = 'VERIFIED';

type HistoryItem = UserActivityHistoryPage['items'][number];

function isCountableRow(item: HistoryItem | null | undefined): boolean {
    if (!item || typeof item !== 'object') return false;
    if (item.verificationStatus !== VERIFIED_STATUS) return false;
    const activityId = item.activityId;
    return Number.isSafeInteger(activityId) && activityId > 0;
}

function isConsistentPage(
    page: UserActivityHistoryPage,
    requestedPage: number,
    expectedTotalPages: number,
): boolean {
    return Array.isArray(page.items)
        && page.page === requestedPage
        && Number.isSafeInteger(page.totalPages)
        && page.totalPages === expectedTotalPages;
}

export async function fetchProfileActivityCount(): Promise<number | null> {
    try {
        const query = toQuery({ page: 1, pageSize: PAGE_SIZE, verificationStatus: VERIFIED_STATUS });
        const first = await apiFetch(`${ENDPOINT}${query}`) as UserActivityHistoryPage;

        const totalPages = first.totalPages;
        if (!Number.isSafeInteger(totalPages) || totalPages < 0 || totalPages > MAX_TOTAL_PAGES) return null;
        if (!Array.isArray(first.items) || first.page !== 1) return null;

        if (totalPages === 0) {
            return first.items.length === 0 ? 0 : null;
        }

        const uniqueIds = new Set<number>();
        for (const item of first.items) {
            if (isCountableRow(item)) uniqueIds.add(item.activityId);
        }

        for (let page = 2; page <= totalPages; page++) {
            const result = await apiFetch(
                `${ENDPOINT}${toQuery({ page, pageSize: PAGE_SIZE, verificationStatus: VERIFIED_STATUS })}`,
            ) as UserActivityHistoryPage;

            if (!isConsistentPage(result, page, totalPages)) return null;

            for (const item of result.items) {
                if (isCountableRow(item)) uniqueIds.add(item.activityId);
            }
        }

        return uniqueIds.size;
    } catch {
        return null;
    }
}