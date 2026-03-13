import api from './api';

export interface FaqItem {
    id: string;
    category_id: string;
    question: string;
    answer: string;
    sort_order: number;
}

export interface FaqCategory {
    id: string;
    slug: string;
    title: string;
    icon: string;
    sort_order: number;
    items: FaqItem[];
}

export interface ContactPayload {
    subject: string;
    message: string;
}

export const supportService = {
    async getFaq(): Promise<FaqCategory[]> {
        const response = await api.get('/support/faq');
        return response.data.data;
    },

    async sendContact(payload: ContactPayload): Promise<void> {
        await api.post('/support/contact', payload);
    }
};
